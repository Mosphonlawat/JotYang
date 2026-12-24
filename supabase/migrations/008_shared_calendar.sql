-- 008: หนึ่งแปลงหนึ่งปฏิทิน เจ้าของสวนกับคนกรีดเห็นและจดที่เดียวกัน

do $$ begin
  if to_regclass('public.tapping_workers') is not null then
    raise exception 'ไฟล์นี้รันไปแล้ว ไม่ต้องรันซ้ำ';
  elsif to_regprocedure('private.tends_plot(uuid)') is null then
    raise exception 'รันไฟล์ 006_weather_fertilizer.sql และ 007_tapping_calendar.sql ก่อน แล้วค่อยรันไฟล์นี้';
  elsif to_regprocedure('public.set_acid(uuid[],boolean)') is null then
    raise exception 'รันไฟล์ 007_tapping_calendar.sql ก่อน แล้วค่อยรันไฟล์นี้';
  end if;
end $$;

-- ---------- รอบกรีดของแปลง ----------
-- เจ้าของตั้งครั้งเดียว เช่น กรีด 2 เว้น 1 หน้าเว็บคำนวณวันต่อไปเรื่อย ๆ จากค่าชุดนี้ จึงไม่ต้องสร้างแถวล่วงหน้า
alter table public.plots
  add column cycle_start date,
  add column cycle_end date, -- ว่าง = วางต่อไปเรื่อย ๆ
  add column cycle_tap smallint check (cycle_tap between 1 and 30),
  add column cycle_rest smallint check (cycle_rest between 0 and 30),
  add constraint cycle_all_or_nothing check (num_nonnulls(cycle_start, cycle_tap, cycle_rest) in (0, 3)),
  add constraint cycle_ends_after_start check (cycle_end >= cycle_start);

-- ---------- หนึ่งแปลงหนึ่งวันมีรายการเดียว ----------
alter table public.tapping_days
  add column shifted boolean not null default false, -- งดแล้วเลื่อนรอบที่เหลือออกไป 1 วัน
  add column recorded_at timestamptz,
  add constraint shifted_only_when_skipped check (not shifted or status = 'skipped');

-- ใครกรีดบ้างในวันนั้น ใช้นับค่าจ้างรายวัน (ไม่มีชื่อเลย = เจ้าของกรีดเอง)
create table public.tapping_workers (
  day_id uuid not null references public.tapping_days (id) on delete cascade,
  agreement_id uuid not null references public.agreements (id),
  payroll_id uuid references public.payrolls (id) on delete set null,
  primary key (day_id, agreement_id)
);
create index on public.tapping_workers (agreement_id);

-- เดิมแยกรายการตามคน วันเดียวกันจึงมีได้หลายรายการ รวมให้เหลือรายการเดียวโดยเก็บผลจริงไว้ก่อนแผน
alter table public.tapping_days add column keep_id uuid; -- รายการที่จะเก็บไว้ของวันนั้น ใช้แค่ตอนรวม
update public.tapping_days d set keep_id = m.keep_id
from (
  select id, first_value(id) over (
    partition by plot_id, tap_date
    order by case status when 'done' then 1 when 'skipped' then 2 else 3 end, agreement_id is null, created_at, id
  ) as keep_id
  from public.tapping_days
) m
where m.id = d.id;

insert into public.tapping_workers (day_id, agreement_id, payroll_id)
select keep_id, agreement_id, payroll_id from public.tapping_days where status = 'done' and agreement_id is not null;

update public.tapping_days k
set was_planned = g.was_planned, note = g.note,
    skip_reason = case when k.status = 'skipped' then coalesce(k.skip_reason, g.skip_reason) end,
    acid_done = case when k.status = 'done' and k.product <> 'latex' then g.acid_done end
from (
  select keep_id, bool_or(was_planned) as was_planned, left(string_agg(distinct note, ' / '), 500) as note,
    min(skip_reason) as skip_reason, bool_and(acid_done) as acid_done
  from public.tapping_days group by keep_id having count(*) > 1
) g
where g.keep_id = k.id;

delete from public.tapping_days where id <> keep_id;

drop policy "ดูวันกรีด" on public.tapping_days;
drop index public.tapping_days_plot_id_tap_date_idx;
alter table public.tapping_days
  drop column keep_id,
  drop column agreement_id,
  drop column payroll_id,
  add unique (plot_id, tap_date);

-- คนกรีดที่ดูแลแปลงอยู่เห็นทุกวันของแปลงเหมือนเจ้าของ รวมวันก่อนที่เขาเข้าสวน
create policy "ดูวันกรีด" on public.tapping_days for select to authenticated
  using ((select private.is_active()) and (private.owns_plot(plot_id) or private.tends_plot(plot_id)));

alter table public.tapping_workers enable row level security;
revoke all on public.tapping_workers from anon, authenticated;
grant select on public.tapping_workers to authenticated;
create policy "ดูคนกรีดของวัน" on public.tapping_workers for select to authenticated
  using (exists (select 1 from public.tapping_days d where d.id = day_id));

-- ---------- รายการล่าสุด ----------
create table public.tapping_log (
  id bigint generated always as identity primary key,
  plot_id uuid not null references public.plots (id) on delete cascade,
  tap_date date, -- ว่าง = เรื่องรอบกรีดของทั้งแปลง
  actor_id uuid not null references public.profiles (id) on delete cascade,
  actor_name text not null,
  kind text not null check (kind in ('status', 'acid', 'crew', 'note', 'cycle')),
  old_value text,
  new_value text,
  detail jsonb,
  created_at timestamptz not null default now()
);
create index on public.tapping_log (plot_id, tap_date);

alter table public.tapping_log enable row level security;
revoke all on public.tapping_log from anon, authenticated;
grant select on public.tapping_log to authenticated;
create policy "ดูรายการล่าสุด" on public.tapping_log for select to authenticated
  using ((select private.is_active()) and (private.owns_plot(plot_id) or private.tends_plot(plot_id)));

-- คนเดิมแก้เรื่องเดิมภายใน 10 นาทีนับเป็นครั้งเดียว กดผิดแล้วกดกลับจะไม่ขึ้นเลย
create function private.log_change(p_plot uuid, p_date date, p_kind text, p_old text, p_new text, p_detail jsonb default null) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.tapping_log;
begin
  select * into l from public.tapping_log
  where plot_id = p_plot and tap_date is not distinct from p_date and kind = p_kind and (kind <> 'crew' or detail = p_detail)
  order by id desc limit 1;
  if l.actor_id = auth.uid() and l.created_at > now() - interval '10 minutes' then
    delete from public.tapping_log where id = l.id;
    p_old := l.old_value;
  end if;
  if p_old is not distinct from p_new and p_new is distinct from 'skipped' then return; end if;
  insert into public.tapping_log (plot_id, tap_date, actor_id, actor_name, kind, old_value, new_value, detail)
  select p_plot, p_date, id, full_name, p_kind, p_old, p_new, p_detail from public.profiles where id = auth.uid();
end $$;

-- ---------- จดจากปฏิทิน ----------
-- เจ้าของจดได้ทุกวัน คนกรีดจดได้ตั้งแต่วันที่เริ่มข้อตกลง ใครจดก่อนก็ได้ อีกฝ่ายแก้ได้
create function private.can_edit_day(p_plot uuid, p_date date) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active() and (private.owns_plot(p_plot) or exists (select 1 from public.agreements
    where plot_id = p_plot and tapper_id = auth.uid() and status = 'active' and start_date <= p_date));
$$;

create function private.assert_can_edit_day(p_plot uuid, p_date date) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if private.can_edit_day(p_plot, p_date) then return; end if;
  if private.is_active() and private.tends_plot(p_plot) then raise exception 'วันก่อนที่คุณเริ่มงาน ดูได้อย่างเดียว'; end if;
  raise exception 'ไม่มีสิทธิ์จดในแปลงนี้';
end $$;

create function private.is_paid(p_day uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tapping_workers where day_id = p_day and payroll_id is not null);
$$;

-- กรีดแล้ว: วันนี้หรือย้อนหลัง นับทุกคนของแปลง / งดกรีด: ล่วงหน้าได้ เลือกเหตุผลและเลื่อนรอบทีหลังได้
create function public.record_tapping(
  p_plot uuid, p_date date, p_status public.tapping_status, p_reason text default null, p_shift boolean default false
) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.tapping_days; v_product public.product_type; v_day uuid;
begin
  perform private.assert_can_edit_day(p_plot, p_date);
  if p_status = 'done' then
    if p_date > private.today() then raise exception 'บันทึกวันล่วงหน้าไม่ได้'; end if;
    select product into v_product from public.plots where id = p_plot;
    if v_product is null then raise exception 'เจ้าของสวนต้องเลือกประเภทยางของแปลงนี้ก่อน'; end if;
    p_reason := null; p_shift := false;
  elsif p_status = 'skipped' then
    if p_date > private.today() + 366 then raise exception 'งดกรีดล่วงหน้าได้ไม่เกิน 1 ปี'; end if;
    p_shift := coalesce(p_shift, false);
  else
    raise exception 'สถานะไม่ถูกต้อง';
  end if;

  select * into d from public.tapping_days where plot_id = p_plot and tap_date = p_date for update;
  if d.status = p_status and d.product is not distinct from v_product
    and d.skip_reason is not distinct from p_reason and d.shifted = p_shift then return; end if; -- อีกฝ่ายจดไว้เหมือนกันแล้ว
  if private.is_paid(d.id) then raise exception 'คิดค่าจ้างวันนี้ไปแล้ว แก้ไม่ได้'; end if;

  insert into public.tapping_days as t (plot_id, tap_date, status, product, skip_reason, shifted, acid_done, recorded_by, recorded_at)
  values (p_plot, p_date, p_status, v_product, p_reason, p_shift, case when v_product <> 'latex' then false end, auth.uid(), now())
  on conflict (plot_id, tap_date) do update
    set status = excluded.status, product = excluded.product, skip_reason = excluded.skip_reason, shifted = excluded.shifted,
        acid_done = case when excluded.acid_done is not null then coalesce(t.acid_done, false) end,
        recorded_by = excluded.recorded_by, recorded_at = excluded.recorded_at
  returning id into v_day;

  if p_status = 'skipped' then
    delete from public.tapping_workers where day_id = v_day;
  elsif d.status is distinct from 'done' then
    -- คนที่เลิกจ้างแล้วนับถึงวันก่อนเลิก วันสุดท้ายถ้ามากรีดให้ใส่ชื่อเอง
    -- คนเดียวกันอาจมีข้อตกลงเก่ากับใหม่ชนวันกัน นับแค่ฉบับล่าสุด
    insert into public.tapping_workers (day_id, agreement_id)
    select distinct on (tapper_id) v_day, id from public.agreements
    where plot_id = p_plot and start_date <= p_date and (status = 'active' or (status = 'ended' and p_date < end_date))
    order by tapper_id, status = 'active' desc, start_date desc
    on conflict do nothing;
  end if;

  perform private.log_change(p_plot, p_date, 'status', coalesce(d.status::text, 'none'), p_status::text,
    case when p_status = 'skipped' then jsonb_build_object('reason', p_reason, 'shifted', p_shift) end);
end $$;

-- ใครไม่มาเอาชื่อออก หรือใส่กลับ คนที่คิดค่าจ้างวันนั้นไปแล้วแก้ไม่ได้
create function public.set_worker(p_day uuid, p_agreement uuid, p_here boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.tapping_days; v_name text; v_changed boolean;
begin
  select * into d from public.tapping_days where id = p_day for update;
  perform private.assert_can_edit_day(d.plot_id, d.tap_date);
  select p.full_name into v_name from public.agreements a join public.profiles p on p.id = a.tapper_id
  where a.id = p_agreement and a.plot_id = d.plot_id and a.status in ('active', 'ended')
    and d.tap_date between a.start_date and coalesce(a.end_date, d.tap_date);
  if d.status <> 'done' or v_name is null then raise exception 'แก้รายชื่อคนกรีดของวันนี้ไม่ได้'; end if;

  if p_here then
    insert into public.tapping_workers (day_id, agreement_id) values (p_day, p_agreement) on conflict do nothing;
    v_changed := found;
  else
    if exists (select 1 from public.tapping_workers where day_id = p_day and agreement_id = p_agreement and payroll_id is not null) then
      raise exception 'คิดค่าจ้างของ%ไปแล้ว เอาชื่อออกไม่ได้', v_name;
    end if;
    delete from public.tapping_workers where day_id = p_day and agreement_id = p_agreement;
    v_changed := found;
  end if;
  if v_changed then
    perform private.log_change(d.plot_id, d.tap_date, 'crew', case when p_here then 'out' else 'in' end,
      case when p_here then 'in' else 'out' end, jsonb_build_object('name', v_name));
  end if;
end $$;

-- หยอดกรดแล้วหรือยัง ส่งได้หลายวันพร้อมกัน (กรีดหลายวันแล้วหยอดทีเดียว) ไม่เกี่ยวกับค่าจ้างจึงแก้ได้เสมอ
create or replace function public.set_acid(p_days uuid[], p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  p_done := coalesce(p_done, false);
  if not exists (select 1 from public.tapping_days d
      where d.id = any (p_days) and d.status = 'done' and d.product <> 'latex' and private.can_edit_day(d.plot_id, d.tap_date)) then
    raise exception 'บันทึกหยอดกรดไม่ได้ ต้องเป็นวันที่กรีดแล้วและไม่ใช่น้ำยางสด';
  end if;
  for r in
    with changed as (
      update public.tapping_days d set acid_done = p_done
      where d.id = any (p_days) and d.status = 'done' and d.product <> 'latex'
        and d.acid_done is distinct from p_done and private.can_edit_day(d.plot_id, d.tap_date)
      returning d.plot_id, d.tap_date
    )
    select plot_id, max(tap_date) as last_date, count(*) as days from changed group by plot_id
  loop
    perform private.log_change(r.plot_id, r.last_date, 'acid', case when p_done then 'no' else 'yes' end,
      case when p_done then 'yes' else 'no' end, case when r.days > 1 then jsonb_build_object('days', r.days) end);
  end loop;
end $$;

create or replace function public.set_tapping_note(p_day uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.tapping_days;
begin
  p_note := nullif(trim(p_note), '');
  if length(p_note) > 500 then raise exception 'หมายเหตุยาวเกินไป'; end if;
  select * into d from public.tapping_days where id = p_day for update;
  perform private.assert_can_edit_day(d.plot_id, d.tap_date);
  update public.tapping_days set note = p_note where id = p_day;
  perform private.log_change(d.plot_id, d.tap_date, 'note', d.note, p_note);
end $$;

-- ยกเลิกที่จดไว้ วันที่เจ้าของเพิ่มในตารางเองจะกลับไปเป็นตามแผน
create or replace function public.clear_tapping(p_day uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.tapping_days; v_back boolean;
begin
  select * into d from public.tapping_days where id = p_day for update;
  perform private.assert_can_edit_day(d.plot_id, d.tap_date);
  if d.status = 'planned' and not private.owns_plot(d.plot_id) then raise exception 'เฉพาะเจ้าของสวนแก้ตารางได้'; end if;
  if private.is_paid(d.id) then raise exception 'คิดค่าจ้างวันนี้ไปแล้ว แก้ไม่ได้'; end if;
  v_back := d.was_planned and d.status <> 'planned';
  if v_back then
    delete from public.tapping_workers where day_id = d.id;
    update public.tapping_days
    set status = 'planned', product = null, skip_reason = null, shifted = false, acid_done = null, recorded_by = null, recorded_at = null
    where id = d.id;
  else
    delete from public.tapping_days where id = d.id;
  end if;
  perform private.log_change(d.plot_id, d.tap_date, 'status', d.status::text, case when v_back then 'planned' else 'none' end);
end $$;

-- ---------- ตารางกรีด เฉพาะเจ้าของ ----------
create function private.assert_owns(p_plot uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_active() or not private.owns_plot(p_plot) then raise exception 'เฉพาะเจ้าของสวนแก้ตารางได้'; end if;
end $$;

-- เพิ่มวันกรีดนอกรอบทีละวัน
create function public.plan_day(p_plot uuid, p_date date) returns void
language plpgsql security definer set search_path = '' as $$
declare v_old text;
begin
  perform private.assert_owns(p_plot);
  if p_date not between private.today() and private.today() + 366 then
    raise exception 'เพิ่มวันกรีดได้ตั้งแต่วันนี้ ไม่เกิน 1 ปี';
  end if;
  select status into v_old from public.tapping_days where plot_id = p_plot and tap_date = p_date;
  insert into public.tapping_days as t (plot_id, tap_date, was_planned) values (p_plot, p_date, true)
  on conflict (plot_id, tap_date) do update
    set status = 'planned', skip_reason = null, shifted = false, was_planned = true, recorded_by = null, recorded_at = null
    where t.status <> 'done';
  if not found then raise exception 'วันนี้จดว่ากรีดแล้ว'; end if;
  perform private.log_change(p_plot, p_date, 'status', coalesce(v_old, 'none'), 'planned');
end $$;

create function private.cycle_text(p public.plots) returns text
language sql stable set search_path = '' as $$
  select case when p.cycle_start is not null then concat_ws('/', p.cycle_tap, p.cycle_rest, p.cycle_start, p.cycle_end) end;
$$;

create function public.set_cycle(p_plot uuid, p_start date, p_end date, p_tap int, p_rest int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_before public.plots; v_after public.plots;
begin
  perform private.assert_owns(p_plot);
  if p_tap is null or p_rest is null or p_tap not between 1 and 30 or p_rest not between 0 and 30 then
    raise exception 'จำนวนวันกรีดหรือวันเว้นไม่ถูกต้อง';
  end if;
  if p_start is null or p_start not between private.today() - 366 and private.today() + 366 or p_end < p_start then
    raise exception 'ช่วงวันที่ไม่ถูกต้อง';
  end if;
  select * into v_before from public.plots where id = p_plot for update;
  update public.plots set cycle_start = p_start, cycle_end = p_end, cycle_tap = p_tap, cycle_rest = p_rest
  where id = p_plot returning * into v_after;
  -- รอบใหม่ใช้แทนแผนเดิมทั้งหมดตั้งแต่วันเริ่ม
  delete from public.tapping_days where plot_id = p_plot and tap_date >= p_start and status = 'planned';
  update public.tapping_days set was_planned = false where plot_id = p_plot and tap_date >= p_start and was_planned;
  perform private.log_change(p_plot, null, 'cycle', private.cycle_text(v_before), private.cycle_text(v_after),
    jsonb_build_object('tap', p_tap, 'rest', p_rest, 'start', p_start));
end $$;

-- หยุดตั้งแต่วันนี้ เช่นช่วงปิดหน้ายาง วันที่ผ่านมาแล้วยังอยู่เหมือนเดิม
create function public.stop_cycle(p_plot uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_before public.plots;
begin
  perform private.assert_owns(p_plot);
  select * into v_before from public.plots where id = p_plot for update;
  if v_before.cycle_start < private.today() then
    update public.plots set cycle_end = private.today() - 1 where id = p_plot;
  else
    update public.plots set cycle_start = null, cycle_end = null, cycle_tap = null, cycle_rest = null where id = p_plot;
  end if;
  delete from public.tapping_days where plot_id = p_plot and tap_date >= private.today() and status = 'planned';
  perform private.log_change(p_plot, null, 'cycle', private.cycle_text(v_before), null);
end $$;

-- ---------- ข้อมูลที่หน้าเว็บอ่าน ----------
-- ชื่อคนที่ทำงานแปลงเดียวกัน ให้เห็นแค่ชื่อ ไม่เห็นเบอร์หรือค่าจ้างของคนกรีดคนอื่น
create function public.plot_people()
returns table (plot_id uuid, person_id uuid, full_name text, agreement_id uuid, start_date date, end_date date)
language sql stable security definer set search_path = '' as $$
  select l.id, p.id, p.full_name, null::uuid, null::date, null::date
  from public.plots l join public.profiles p on p.id = l.owner_id
  where private.is_active() and (l.owner_id = auth.uid() or private.tends_plot(l.id))
  union all
  select a.plot_id, p.id, p.full_name, a.id, a.start_date, a.end_date
  from public.agreements a join public.profiles p on p.id = a.tapper_id
  where private.is_active() and a.status in ('active', 'ended') and (a.owner_id = auth.uid() or private.tends_plot(a.plot_id))
  order by 5 nulls first, 3;
$$;

-- เลขนี้เปลี่ยนเมื่ออีกฝ่ายจดหรือแก้อะไร หน้าเว็บที่เปิดค้างไว้ใช้เช็กว่าต้องโหลดใหม่ไหม (เห็นเฉพาะแปลงตัวเองตาม RLS)
create function public.calendar_version() returns text
language sql stable set search_path = '' as $$
  select md5(concat_ws('|',
    (select max(id) from public.tapping_log),
    (select string_agg(concat_ws(',', p.id, p.name, p.product, p.cycle_tap, p.cycle_rest, p.cycle_start, p.cycle_end), ';' order by p.id) from public.plots p),
    (select string_agg(concat_ws(',', a.id, a.status), ';' order by a.id) from public.agreements a)));
$$;

-- ---------- ปรับฟังก์ชันเดิมให้นับจากรายชื่อคนกรีด ----------
-- ปฏิทินเป็นของแปลง เลิกจ้างแล้วตารางยังอยู่
create or replace function public.end_agreement(p_agreement uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.agreements
  set status = case when status = 'pending' then 'declined' else 'ended' end::public.agreement_status,
      end_date = greatest(start_date, private.today())
  where id = p_agreement and owner_id = auth.uid() and status in ('pending', 'active') and private.is_active();
  if not found then raise exception 'สิ้นสุดข้อตกลงนี้ไม่ได้'; end if;
end $$;

create or replace function public.create_payroll(p_agreement uuid, p_start date, p_end date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare a public.agreements; pid uuid; v_share numeric; v_days int; v_gross numeric; v_left numeric; r record; take numeric;
begin
  select * into a from public.agreements
  where id = p_agreement and owner_id = auth.uid() and status in ('active', 'ended') for update;
  if a.id is null or not private.is_active() then raise exception 'ไม่มีสิทธิ์ทำค่าจ้างนี้'; end if;
  if p_end < p_start or p_end > private.today() then raise exception 'ช่วงวันที่ไม่ถูกต้อง'; end if;
  if exists (select 1 from public.weigh_slips where agreement_id = a.id
      and sold_on between p_start and p_end and status = 'pending') then
    raise exception 'ยังมีใบชั่งรอยืนยันในช่วงนี้ ยืนยันก่อนทำค่าจ้าง';
  end if;

  insert into public.payrolls (agreement_id, period_start, period_end) values (a.id, p_start, p_end) returning id into pid;

  update public.weigh_slips set payroll_id = pid
  where agreement_id = a.id and sold_on between p_start and p_end and payroll_id is null;
  select coalesce(sum(tapper_amount), 0) into v_share from public.weigh_slips where payroll_id = pid;

  update public.tapping_workers w set payroll_id = pid from public.tapping_days d
  where w.agreement_id = a.id and w.payroll_id is null
    and d.id = w.day_id and d.status = 'done' and d.tap_date between p_start and p_end;
  get diagnostics v_days = row_count;

  v_gross := v_share + v_days * coalesce(a.daily_wage, 0);
  if v_gross = 0 then raise exception 'ไม่มียอดค่าจ้างค้างในช่วงนี้'; end if;

  v_left := v_gross;
  for r in
    select adv.id, adv.amount - coalesce((select sum(pa.amount) from public.payroll_advances pa where pa.advance_id = adv.id), 0) as due
    from public.advances adv where adv.agreement_id = a.id and adv.paid_on <= p_end
    order by adv.paid_on, adv.created_at
  loop
    take := least(r.due, v_left);
    if take > 0 then
      insert into public.payroll_advances values (pid, r.id, take);
      v_left := v_left - take;
    end if;
  end loop;

  update public.payrolls set share_amount = v_share, days_worked = v_days,
    daily_amount = v_days * coalesce(a.daily_wage, 0), advance_deducted = v_gross - v_left
  where id = pid;
  return pid;
end $$;

create or replace function private.ledger(p_year int)
returns table (d date, plot_id uuid, income numeric, wages numeric, expense numeric, kg numeric)
language sql stable security definer set search_path = '' as $$
  select s.sold_on, s.plot_id, s.total_amount, s.tapper_amount, 0::numeric, s.billable_kg
  from public.weigh_slips s join public.plots p on p.id = s.plot_id
  where p.owner_id = auth.uid() and s.status = 'confirmed' and extract(year from s.sold_on) = p_year
  union all
  select t.tap_date, t.plot_id, 0, a.daily_wage, 0, 0
  from public.tapping_workers w join public.tapping_days t on t.id = w.day_id join public.agreements a on a.id = w.agreement_id
  where a.owner_id = auth.uid() and a.kind = 'daily' and t.status = 'done' and extract(year from t.tap_date) = p_year
  union all
  select e.spent_on, e.plot_id, 0, 0, e.amount, 0
  from public.expenses e
  where e.owner_id = auth.uid() and extract(year from e.spent_on) = p_year;
$$;

-- แทนด้วยฟังก์ชันด้านบนแล้ว
drop function public.record_tapping(uuid, uuid, date, public.tapping_status, text),
  public.plan_tapping(uuid, uuid, date, date, int, int);

-- ---------- สิทธิ์เรียกฟังก์ชัน ----------
revoke execute on function private.log_change(uuid, date, text, text, text, jsonb), private.can_edit_day(uuid, date),
  private.assert_can_edit_day(uuid, date), private.is_paid(uuid), private.assert_owns(uuid), private.cycle_text(public.plots) from public;

revoke execute on function public.record_tapping(uuid, date, public.tapping_status, text, boolean),
  public.set_worker(uuid, uuid, boolean), public.plan_day(uuid, date), public.set_cycle(uuid, date, date, int, int),
  public.stop_cycle(uuid), public.plot_people(), public.calendar_version() from public, anon;
grant execute on function public.record_tapping(uuid, date, public.tapping_status, text, boolean),
  public.set_worker(uuid, uuid, boolean), public.plan_day(uuid, date), public.set_cycle(uuid, date, date, int, int),
  public.stop_cycle(uuid), public.plot_people(), public.calendar_version() to authenticated;
