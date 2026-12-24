-- 009: รายรับอื่น แก้ไขรายการที่จดไว้ รูปใส่ปุ๋ย และข้อมูลโปรไฟล์

do $$ begin
  if to_regclass('public.incomes') is not null then
    raise exception 'ไฟล์นี้รันไปแล้ว ไม่ต้องรันซ้ำ';
  elsif to_regclass('public.tapping_workers') is null then
    raise exception 'รันไฟล์ 008_shared_calendar.sql ก่อน แล้วค่อยรันไฟล์นี้';
  end if;
end $$;

-- ---------- โปรไฟล์ ----------
alter table public.profiles
  -- รูปย่อ 160x160 เก็บในตารางเลย ใครเห็นโปรไฟล์ก็เห็นรูป ไม่ต้องขอลิงก์รูปทุกหน้า
  add column avatar text check (length(avatar) <= 40000 and avatar ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'),
  add column promptpay text check (promptpay ~ '^0[0-9]{9}$'), -- เบอร์พร้อมเพย์ที่คนกรีดใช้รับค่าจ้าง
  add column farm_name text check (length(trim(farm_name)) between 1 and 120),
  add column address text check (length(address) <= 300);
grant update (avatar, promptpay, farm_name, address) on public.profiles to authenticated;

-- คำเชิญบอกชื่อสวนและที่อยู่ด้วย
drop function public.preview_invite(text);
create function public.preview_invite(p_code text)
returns table (
  plot_name text, area_rai numeric, owner_name text, owner_phone text, farm_name text, address text,
  kind public.agreement_kind, rate numeric, start_date date, expires_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select p.name, p.area_rai, o.full_name, o.phone, o.farm_name, o.address, i.kind, i.rate, i.start_date, i.expires_at
  from public.invites i
  join public.plots p on p.id = i.plot_id
  join public.profiles o on o.id = i.owner_id and o.status = 'active'
  where i.code = p_code and i.agreement_id is null and i.expires_at > now() and private.has_role('tapper');
$$;

-- ---------- รายรับอื่น ----------
-- ยอดขายยางมาจากใบชั่งอยู่แล้ว ตารางนี้เก็บเฉพาะเงินที่ได้จากทางอื่น
create table public.incomes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id),
  plot_id uuid references public.plots (id),
  source text not null check (length(trim(source)) between 1 and 80), -- ได้เงินจากอะไร พิมพ์เอง
  amount numeric(12, 2) not null check (amount > 0),
  received_on date not null,
  note text check (length(note) <= 500),
  created_at timestamptz not null default now()
);
create index on public.incomes (owner_id, received_on);

alter table public.incomes enable row level security;
revoke all on public.incomes from anon, authenticated;
grant select, delete, insert (plot_id, source, amount, received_on, note), update (plot_id, source, amount, received_on, note)
  on public.incomes to authenticated;
create policy "รายรับของตัวเอง" on public.incomes for all to authenticated
  using ((select private.is_active()) and owner_id = (select auth.uid()))
  with check ((select private.has_role('owner')) and owner_id = (select auth.uid()) and (plot_id is null or private.owns_plot(plot_id)));

-- รายงานรวมรายรับอื่นด้วย
create or replace function private.ledger(p_year int)
returns table (d date, plot_id uuid, income numeric, wages numeric, expense numeric, kg numeric)
language sql stable security definer set search_path = '' as $$
  select s.sold_on, s.plot_id, s.total_amount, s.tapper_amount, 0::numeric, s.billable_kg
  from public.weigh_slips s join public.plots p on p.id = s.plot_id
  where p.owner_id = auth.uid() and s.status = 'confirmed' and extract(year from s.sold_on) = p_year
  union all
  select i.received_on, i.plot_id, i.amount, 0, 0, 0
  from public.incomes i
  where i.owner_id = auth.uid() and extract(year from i.received_on) = p_year
  union all
  select t.tap_date, t.plot_id, 0, a.daily_wage, 0, 0
  from public.tapping_workers w join public.tapping_days t on t.id = w.day_id join public.agreements a on a.id = w.agreement_id
  where a.owner_id = auth.uid() and a.kind = 'daily' and t.status = 'done' and extract(year from t.tap_date) = p_year
  union all
  select e.spent_on, e.plot_id, 0, 0, e.amount, 0
  from public.expenses e
  where e.owner_id = auth.uid() and extract(year from e.spent_on) = p_year;
$$;

create or replace function public.report_plots(p_year int)
returns table (plot_id uuid, plot_name text, area_rai numeric, income numeric, wages numeric, expense numeric, profit numeric, kg numeric, kg_per_rai numeric)
language sql stable security definer set search_path = '' as $$
  select l.plot_id, coalesce(p.name, 'ส่วนกลาง ไม่ระบุแปลง'), p.area_rai, sum(l.income), sum(l.wages), sum(l.expense),
    sum(l.income - l.wages - l.expense), sum(l.kg), round(sum(l.kg) / p.area_rai, 2)
  from private.ledger(p_year) l left join public.plots p on p.id = l.plot_id
  where private.is_active()
  group by l.plot_id, p.name, p.area_rai order by p.name nulls last;
$$;

-- ---------- แก้ไขรายจ่าย ----------
grant update (plot_id, category_id, amount, spent_on, note) on public.expenses to authenticated;
create policy "แก้รายจ่าย" on public.expenses for update to authenticated
  using ((select private.is_active()) and owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and (plot_id is null or private.owns_plot(plot_id)));

-- ---------- แก้ไขเงินเบิก (ที่ยังไม่ถูกหักในใบสรุปค่าจ้าง) ----------
grant update (agreement_id, amount, paid_on, note) on public.advances to authenticated;
create policy "แก้เงินเบิก" on public.advances for update to authenticated
  using ((select private.is_active())
    and exists (select 1 from public.agreements a where a.id = agreement_id and a.owner_id = (select auth.uid()))
    and not exists (select 1 from public.payroll_advances pa where pa.advance_id = advances.id))
  with check (exists (select 1 from public.agreements a
    where a.id = agreement_id and a.owner_id = (select auth.uid()) and a.status in ('active', 'ended')));

-- ---------- แก้ไขใบชั่ง ----------
-- เจ้าของแก้ได้จนกว่าจะคิดค่าจ้าง คนกรีดแก้ใบของตัวเองได้จนกว่าเจ้าของจะยืนยัน ยอดเงินคำนวณใหม่ในฐานข้อมูลเสมอ
grant update (plot_id, agreement_id, sold_on, product, gross_kg, tare_kg, drc_pct, price_per_kg, photo_path, note)
  on public.weigh_slips to authenticated;
create policy "แก้ใบชั่ง" on public.weigh_slips for update to authenticated
  using ((select private.is_active()) and payroll_id is null
    and (private.owns_plot(plot_id) or (created_by = (select auth.uid()) and status = 'pending')))
  with check (payroll_id is null and (private.owns_plot(plot_id) or private.is_tapper_of(agreement_id)));

-- เดิมบังคับให้รูปอยู่ในโฟลเดอร์ของแปลงเสมอ ทำให้ย้ายใบที่มีรูปไปอีกแปลงไม่ได้ ย้ายไปตรวจใน trigger แทน
do $$
declare c text;
begin
  select conname into strict c from pg_constraint
  where conrelid = 'public.weigh_slips'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%photo_path%';
  execute format('alter table public.weigh_slips drop constraint %I', c);
end $$;

create or replace function private.fill_weigh_slip() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a public.agreements;
begin
  perform private.assert_can_record(new.plot_id, new.agreement_id, new.sold_on);
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.payroll_id := null;
    -- เจ้าของบันทึกเอง = ยืนยันแล้ว / คนกรีดบันทึก = รอเจ้าของยืนยัน
    new.status := case when private.owns_plot(new.plot_id) then 'confirmed' else 'pending' end::public.slip_status;
  end if;
  -- รูปใหม่ต้องอยู่ในโฟลเดอร์ของแปลงนั้น กันการชี้ไปที่รูปของสวนอื่น
  if new.photo_path not like new.plot_id::text || '/%' and (tg_op = 'INSERT' or new.photo_path is distinct from old.photo_path) then
    raise exception 'รูปใบชั่งไม่ถูกต้อง';
  end if;
  select * into a from public.agreements where id = new.agreement_id;
  new.net_kg := new.gross_kg - new.tare_kg;
  -- น้ำยางสดคิดเงินจากเนื้อยางแห้ง (% DRC)
  new.billable_kg := round(new.net_kg * coalesce(new.drc_pct, 100) / 100, 2);
  new.total_amount := round(new.billable_kg * new.price_per_kg, 2);
  new.tapper_amount := case when a.kind = 'share'
    then round(new.total_amount * a.tapper_share_pct / 100, 2) else 0 end;
  new.owner_amount := new.total_amount - new.tapper_amount;
  return new;
end $$;

-- ทำงานเฉพาะตอนแก้ข้อมูลในใบ ไม่เกี่ยวกับการยืนยันหรือคิดค่าจ้าง
create trigger refill_weigh_slip
  before update of plot_id, agreement_id, sold_on, product, gross_kg, tare_kg, drc_pct, price_per_kg, photo_path on public.weigh_slips
  for each row execute function private.fill_weigh_slip();

-- ---------- ใส่ปุ๋ย: รูป และการแก้ไข ----------
alter table public.fertilizer_logs
  add column photo_paths text[] not null default '{}' check (cardinality(photo_paths) <= 4);

-- เจ้าของย้ายรายการของคนกรีดไปแปลงอื่นได้แล้ว คนจดจึงเห็นรายการของตัวเองเฉพาะในแปลงที่เคยทำ
alter policy "ดูบันทึกปุ๋ย" on public.fertilizer_logs
  using ((select private.is_active()) and (private.owns_plot(plot_id) or private.tends_plot(plot_id)
    or (created_by = (select auth.uid()) and private.taps_plot(plot_id))));

-- p_log ว่าง = รายการใหม่ / คนกรีดต้องแนบรูปอย่างน้อย 1 รูป เจ้าของไม่บังคับ
create function public.save_fertilizer(
  p_log uuid, p_plot uuid, p_date date, p_formula text, p_kg numeric, p_remind_months int, p_note text, p_cost numeric, p_photos text[]
) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.fertilizer_logs; v_owner boolean := private.owns_plot(p_plot);
begin
  if not private.is_active() or not (v_owner or private.tends_plot(p_plot)) then
    raise exception 'ไม่มีสิทธิ์บันทึกในแปลงนี้';
  end if;
  if p_log is not null then
    select * into l from public.fertilizer_logs where id = p_log for update;
    -- เงื่อนไขเดียวกับการลบ: เจ้าของแก้ได้ทุกรายการ คนกรีดแก้ได้เฉพาะที่ตัวเองจดและเจ้าของยังไม่ได้ใส่ค่าปุ๋ย
    if l.id is null or not (private.owns_plot(l.plot_id)
        or (l.created_by = auth.uid() and private.tends_plot(l.plot_id) and l.expense_id is null)) then
      raise exception 'แก้ไม่ได้ คนกรีดแก้ได้เฉพาะที่ตัวเองจด และเจ้าของยังไม่ได้ใส่ค่าปุ๋ย';
    end if;
  end if;
  if p_date > private.today() then raise exception 'บันทึกวันล่วงหน้าไม่ได้'; end if;
  if p_remind_months not between 1 and 24 then raise exception 'รอบเตือนไม่ถูกต้อง'; end if;
  if p_cost is not null and not v_owner then raise exception 'เฉพาะเจ้าของสวนที่ใส่ค่าปุ๋ยได้'; end if;
  p_photos := coalesce(p_photos, '{}');
  if not v_owner and cardinality(p_photos) = 0 then raise exception 'แนบรูปการใส่ปุ๋ยอย่างน้อย 1 รูป'; end if;
  if cardinality(p_photos) > 4 then raise exception 'แนบได้ไม่เกิน 4 รูป'; end if;
  -- รูปใหม่ต้องอยู่ในโฟลเดอร์ของแปลงนั้น รูปเดิมของรายการนี้ใช้ต่อได้
  if exists (select 1 from unnest(p_photos) as x
      where x not like p_plot::text || '/%' and x <> all (coalesce(l.photo_paths, '{}'))) then
    raise exception 'รูปไม่ถูกต้อง';
  end if;

  if p_log is null then
    insert into public.fertilizer_logs (plot_id, applied_on, formula, amount_kg, next_due_on, note, created_by, photo_paths)
    values (p_plot, p_date, trim(p_formula), p_kg, (p_date + make_interval(months => p_remind_months))::date, p_note, auth.uid(), p_photos)
    returning * into l;
  else
    update public.fertilizer_logs
    set plot_id = p_plot, applied_on = p_date, formula = trim(p_formula), amount_kg = p_kg,
        next_due_on = (p_date + make_interval(months => p_remind_months))::date, note = p_note, photo_paths = p_photos
    where id = p_log returning * into l;
  end if;

  if not v_owner then return; end if;
  if p_cost is not null then
    perform public.set_fertilizer_cost(l.id, p_cost);
  elsif l.expense_id is not null then
    delete from public.expenses where id = l.expense_id; -- ลบค่าปุ๋ยออกจากช่อง = ไม่มีรายจ่ายนี้
  end if;
  -- รายจ่ายที่ผูกไว้ต้องตรงกับวันที่ แปลง และสูตรที่แก้
  update public.expenses e
  set plot_id = f.plot_id, spent_on = f.applied_on, note = f.formula || ' ' || trim_scale(f.amount_kg) || ' กก.'
  from public.fertilizer_logs f where f.id = l.id and e.id = f.expense_id;
end $$;
drop function public.log_fertilizer(uuid, date, text, numeric, int, text, numeric);

-- ที่เก็บรูปใส่ปุ๋ย (ส่วนตัว) เก็บเป็น <รหัสแปลง>/<ชื่อไฟล์>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fertilizer', 'fertilizer', false, 2097152, array['image/jpeg']);

-- เห็นรายการใส่ปุ๋ยไหนก็เห็นรูปของรายการนั้น เจ้าของแปลงต้องเห็นทุกไฟล์ในโฟลเดอร์ของแปลง จึงจะลบไฟล์ได้หลังลบรายการแล้ว
create policy "ดูรูปใส่ปุ๋ย" on storage.objects for select to authenticated
  using (bucket_id = 'fertilizer' and (select private.is_active()) and (
    exists (select 1 from public.plots p where p.owner_id = (select auth.uid())
      and p.id::text = (storage.foldername(storage.objects.name))[1])
    or owner_id = (select auth.uid())::text
    or exists (select 1 from public.fertilizer_logs f where storage.objects.name = any (f.photo_paths))));

create policy "อัปโหลดรูปใส่ปุ๋ย" on storage.objects for insert to authenticated
  with check (bucket_id = 'fertilizer' and (select private.is_active())
    and exists (select 1 from public.plots p where p.id::text = (storage.foldername(storage.objects.name))[1]
      and (p.owner_id = (select auth.uid()) or private.tends_plot(p.id))));

-- คนกรีดลบได้เฉพาะไฟล์ที่ตัวเองส่งและไม่มีรายการไหนใช้แล้ว รูปที่เป็นหลักฐานอยู่จึงหายเองไม่ได้
create policy "ลบรูปใส่ปุ๋ย" on storage.objects for delete to authenticated
  using (bucket_id = 'fertilizer' and (select private.is_active()) and (
    exists (select 1 from public.plots p where p.owner_id = (select auth.uid())
      and p.id::text = (storage.foldername(storage.objects.name))[1])
    or (owner_id = (select auth.uid())::text
      and not exists (select 1 from public.fertilizer_logs f where storage.objects.name = any (f.photo_paths)))));

-- ---------- สิทธิ์เรียกฟังก์ชัน ----------
revoke execute on function public.preview_invite(text),
  public.save_fertilizer(uuid, uuid, date, text, numeric, int, text, numeric, text[]) from public, anon;
grant execute on function public.preview_invite(text),
  public.save_fertilizer(uuid, uuid, date, text, numeric, int, text, numeric, text[]) to authenticated;
