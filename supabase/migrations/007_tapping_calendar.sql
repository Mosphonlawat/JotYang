-- 007: จดวันกรีดจากปฏิทิน ประเภทยางของแปลง สถานะหยอดกรด และเหตุผลที่งดกรีด

-- ---------- ประเภทยางของแปลง ----------
-- น้ำยางสดไม่ต้องหยอดกรด จึงไม่มีสถานะนี้ / ขี้ยางเป็นของเหลือจากการกรีด ไม่ใช่ประเภทของแปลง
alter table public.plots add column product public.product_type check (product <> 'scrap');
grant insert (product), update (product) on public.plots to authenticated;

-- ---------- รายละเอียดของแต่ละวัน ----------
alter table public.tapping_days
  add column skip_reason text check (skip_reason in ('rain', 'rest', 'busy', 'other')),
  add column acid_done boolean, -- ว่าง = ไม่มีสถานะ (น้ำยางสด ยังไม่กรีด หรือจดไว้ก่อนมีฟังก์ชันนี้)
  add column was_planned boolean not null default false, -- มาจากตาราง ถ้ายกเลิกที่จดจะกลับไปเป็นตามแผน
  add column recorded_by uuid references public.profiles (id), -- คนที่กดสถานะล่าสุด
  add constraint reason_only_when_skipped check (skip_reason is null or status = 'skipped'),
  add constraint acid_only_when_tapped check (acid_done is null or (status = 'done' and coalesce(product, 'latex') <> 'latex'));
update public.tapping_days set was_planned = true where status = 'planned';
create index on public.tapping_days (recorded_by);

-- แยกการตรวจสิทธิ์ออกจากการห้ามวันล่วงหน้า เพราะงดกรีดล่วงหน้าได้
create function private.assert_works_on(p_plot uuid, p_agreement uuid, p_date date) returns void
language plpgsql stable security definer set search_path = '' as $$
declare a public.agreements;
begin
  if not private.is_active() then raise exception 'บัญชีนี้ใช้งานไม่ได้'; end if;
  if p_agreement is null then
    if not private.owns_plot(p_plot) then raise exception 'ไม่มีสิทธิ์บันทึกในแปลงนี้'; end if;
    return;
  end if;
  select * into a from public.agreements where id = p_agreement and plot_id = p_plot;
  if a.id is null or auth.uid() not in (a.owner_id, a.tapper_id) then
    raise exception 'ไม่มีสิทธิ์บันทึกในแปลงนี้';
  end if;
  if a.status not in ('active', 'ended') or (a.status = 'ended' and auth.uid() <> a.owner_id) then
    raise exception 'ข้อตกลงนี้ยังไม่เริ่มหรือสิ้นสุดแล้ว';
  end if;
  if p_date < a.start_date or p_date > coalesce(a.end_date, p_date) then
    raise exception 'วันที่อยู่นอกช่วงของข้อตกลง';
  end if;
end $$;
revoke execute on function private.assert_works_on(uuid, uuid, date) from public;

create or replace function private.assert_can_record(p_plot uuid, p_agreement uuid, p_date date) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_date > private.today() then raise exception 'บันทึกวันล่วงหน้าไม่ได้'; end if;
  perform private.assert_works_on(p_plot, p_agreement, p_date);
end $$;

-- ---------- จดจากปฏิทิน ----------
-- กรีดแล้ว: วันนี้หรือย้อนหลัง ผลผลิตเอาจากประเภทของแปลง / งดกรีด: ล่วงหน้าได้ เลือกเหตุผลทีหลังได้
create function public.record_tapping(
  p_plot uuid, p_agreement uuid, p_date date, p_status public.tapping_status, p_reason text
) returns void
language plpgsql security definer set search_path = '' as $$
declare v_product public.product_type;
begin
  if p_status = 'done' then
    perform private.assert_can_record(p_plot, p_agreement, p_date);
    select product into v_product from public.plots where id = p_plot;
    if v_product is null then raise exception 'เจ้าของสวนต้องเลือกประเภทยางของแปลงนี้ก่อน'; end if;
  elsif p_status = 'skipped' then
    if p_date > private.today() + 366 then raise exception 'งดกรีดล่วงหน้าได้ไม่เกิน 1 ปี'; end if;
    perform private.assert_works_on(p_plot, p_agreement, p_date);
  else
    raise exception 'สถานะไม่ถูกต้อง';
  end if;

  insert into public.tapping_days as d (plot_id, agreement_id, tap_date, status, product, skip_reason, acid_done, recorded_by)
  values (p_plot, p_agreement, p_date, p_status, v_product,
    case when p_status = 'skipped' then p_reason end,
    case when v_product <> 'latex' then false end, auth.uid())
  on conflict (plot_id, agreement_id, tap_date) do update
    set status = excluded.status, product = excluded.product, skip_reason = excluded.skip_reason,
        acid_done = case when excluded.acid_done is not null then coalesce(d.acid_done, false) end,
        recorded_by = excluded.recorded_by
    -- วันที่เจ้าของสั่งงดไว้ มีแต่เจ้าของที่เปลี่ยนกลับได้
    where d.payroll_id is null
      and (d.status <> 'skipped' or d.recorded_by = auth.uid() or private.owns_plot(d.plot_id));
  if not found then raise exception 'แก้ไม่ได้ วันนี้คิดค่าจ้างไปแล้วหรือเจ้าของสวนสั่งงดไว้'; end if;
end $$;

-- หยอดกรดแล้วหรือยัง ส่งได้หลายวันพร้อมกัน (กรีดหลายวันแล้วหยอดทีเดียว) ไม่เกี่ยวกับค่าจ้างจึงแก้ได้เสมอ
create function public.set_acid(p_days uuid[], p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.tapping_days d set acid_done = coalesce(p_done, false)
  where d.id = any (p_days) and d.status = 'done' and d.product <> 'latex' and private.is_active()
    and (private.owns_plot(d.plot_id) or (private.is_tapper_of(d.agreement_id) and private.tends_plot(d.plot_id)));
  if not found then raise exception 'บันทึกหยอดกรดไม่ได้ ต้องเป็นวันที่กรีดแล้วและไม่ใช่น้ำยางสด'; end if;
end $$;

create function public.set_tapping_note(p_day uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if length(p_note) > 500 then raise exception 'หมายเหตุยาวเกินไป'; end if;
  update public.tapping_days d set note = nullif(trim(p_note), '')
  where d.id = p_day and private.is_active()
    and (private.owns_plot(d.plot_id) or (private.is_tapper_of(d.agreement_id) and private.tends_plot(d.plot_id)));
  if not found then raise exception 'ไม่มีสิทธิ์แก้รายการนี้'; end if;
end $$;

-- กดผิดวัน: เจ้าของยกเลิกได้ทุกรายการ คนกรีดยกเลิกได้เฉพาะที่ตัวเองจด
create function public.clear_tapping(p_day uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.tapping_days;
begin
  select * into d from public.tapping_days where id = p_day for update;
  if d.id is null or not private.is_active()
    or not (private.owns_plot(d.plot_id) or (d.recorded_by is not null and d.recorded_by = auth.uid() and private.tends_plot(d.plot_id))) then
    raise exception 'ยกเลิกได้เฉพาะรายการที่ตัวเองจด';
  end if;
  if d.payroll_id is not null then raise exception 'คิดค่าจ้างวันนี้ไปแล้ว แก้ไม่ได้'; end if;
  if d.was_planned and d.status <> 'planned' then
    update public.tapping_days
    set status = 'planned', product = null, skip_reason = null, acid_done = null, recorded_by = null
    where id = d.id;
  else
    delete from public.tapping_days where id = d.id;
  end if;
end $$;

-- ---------- ปรับฟังก์ชันเดิม ----------
create or replace function public.plan_tapping(
  p_plot uuid, p_agreement uuid, p_start date, p_end date, p_tap int, p_rest int
) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not private.is_active() or not private.owns_plot(p_plot) then raise exception 'ไม่มีสิทธิ์ในแปลงนี้'; end if;
  if p_tap is null or p_rest is null or p_tap not between 1 and 30 or p_rest not between 0 and 30 then
    raise exception 'จำนวนวันกรีดหรือวันเว้นไม่ถูกต้อง';
  end if;
  if p_end < p_start or p_end - p_start > 366 then raise exception 'ช่วงวันที่ไม่ถูกต้อง (ไม่เกิน 1 ปี)'; end if;
  if p_agreement is not null and not exists (select 1 from public.agreements
      where id = p_agreement and plot_id = p_plot and status = 'active' and start_date <= p_start) then
    raise exception 'ข้อตกลงยังไม่เริ่มในช่วงวันที่นี้';
  end if;
  insert into public.tapping_days (plot_id, agreement_id, tap_date, was_planned)
  select p_plot, p_agreement, p_start + i, true
  from generate_series(0, p_end - p_start) as i
  where i % (p_tap + p_rest) < p_tap
  on conflict (plot_id, agreement_id, tap_date) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.end_agreement(p_agreement uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.agreements
  set status = case when status = 'pending' then 'declined' else 'ended' end::public.agreement_status,
      end_date = greatest(start_date, private.today())
  where id = p_agreement and owner_id = auth.uid() and status in ('pending', 'active') and private.is_active();
  if not found then raise exception 'สิ้นสุดข้อตกลงนี้ไม่ได้'; end if;
  delete from public.tapping_days
  where agreement_id = p_agreement and status in ('planned', 'skipped') and tap_date > private.today();
end $$;

-- แทนด้วยฟังก์ชันด้านบนแล้ว
drop function public.log_tapping(uuid, uuid, date, public.product_type, text), public.skip_tapping(uuid), public.delete_tapping(uuid);

revoke execute on function public.record_tapping(uuid, uuid, date, public.tapping_status, text),
  public.set_acid(uuid[], boolean), public.set_tapping_note(uuid, text), public.clear_tapping(uuid) from public, anon;
grant execute on function public.record_tapping(uuid, uuid, date, public.tapping_status, text),
  public.set_acid(uuid[], boolean), public.set_tapping_note(uuid, text), public.clear_tapping(uuid) to authenticated;
