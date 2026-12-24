-- 012: ข้อมูลคนกรีดเห็นได้หลังตอบรับ เลิกจ้างแล้วดูได้อย่างเดียว และจดประวัติตอนตั้งรหัสผ่านใหม่

do $$ begin
  if to_regprocedure('public.schema_version()') is not null then
    raise exception 'ไฟล์นี้รันไปแล้ว ไม่ต้องรันซ้ำ';
  elsif to_regclass('public.audit_log') is null then
    raise exception 'รันไฟล์ 011_admin_tools.sql ก่อน แล้วค่อยรันไฟล์นี้';
  end if;
end $$;

-- ---------- เห็นข้อมูลกันเมื่อตกลงกันแล้ว ----------
-- เจ้าของเห็นชื่อ เบอร์ รูป และพร้อมเพย์ของคนกรีดหลังคนกรีดตอบรับเท่านั้น ส่วนคนกรีดเห็นเจ้าของที่ส่งข้อตกลงมาให้
create or replace function private.works_with(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.agreements
    where (owner_id = auth.uid() and tapper_id = other and status in ('active', 'ended'))
       or (tapper_id = auth.uid() and owner_id = other and status <> 'declined'));
$$;

-- เบอร์ที่เจ้าของพิมพ์เอง ระหว่างรอตอบรับหน้าแปลงใช้บอกว่าส่งไปหาเบอร์ไหน
alter table public.agreements add column offer_phone text;
update public.agreements a set offer_phone = p.phone
from public.profiles p where p.id = a.tapper_id and a.status in ('pending', 'declined');

create or replace function public.create_agreement(
  p_plot uuid, p_phone text, p_kind public.agreement_kind, p_rate numeric, p_start date
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare t uuid; new_id uuid;
begin
  if not private.is_active() or not private.owns_plot(p_plot) then
    raise exception 'ไม่มีสิทธิ์ในแปลงนี้';
  end if;
  select id into t from public.profiles where phone = p_phone and role = 'tapper' and status = 'active';
  if t is null then raise exception 'ไม่พบคนกรีดที่ใช้เบอร์นี้ ให้คนกรีดสมัครสมาชิกก่อน'; end if;
  if exists (select 1 from public.agreements
      where plot_id = p_plot and tapper_id = t and status in ('pending', 'active')) then
    raise exception 'คนกรีดคนนี้มีข้อตกลงกับแปลงนี้อยู่แล้ว';
  end if;
  insert into public.agreements (plot_id, owner_id, tapper_id, kind, tapper_share_pct, daily_wage, start_date, offer_phone)
  values (p_plot, auth.uid(), t, p_kind,
    case when p_kind = 'share' then p_rate end, case when p_kind = 'daily' then p_rate end, p_start, p_phone)
  returning id into new_id;
  return new_id;
end $$;

-- ---------- เลิกจ้างแล้วดูได้อย่างเดียว ----------
create function private.tends_agreement(a uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.agreements where id = a and tapper_id = auth.uid() and status = 'active');
$$;

alter policy "แก้ใบชั่ง" on public.weigh_slips
  using ((select private.is_active()) and private.is_unpaid(payroll_id) and (private.owns_plot(plot_id)
    or (created_by = (select auth.uid()) and status = 'pending' and private.tends_agreement(agreement_id))))
  with check (private.owns_plot(plot_id) or private.tends_agreement(agreement_id));
alter policy "ลบใบชั่ง" on public.weigh_slips
  using ((select private.is_active()) and private.is_unpaid(payroll_id) and (private.owns_plot(plot_id)
    or (created_by = (select auth.uid()) and status = 'pending' and private.tends_agreement(agreement_id))));

create or replace function public.receive_payroll(p_payroll uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.payrolls p set status = 'received', received_at = now() from public.agreements a
  where p.id = p_payroll and a.id = p.agreement_id and a.tapper_id = auth.uid() and a.status = 'active'
    and p.status = 'paid' and private.is_active();
  if not found then raise exception 'ยืนยันรับเงินไม่ได้'; end if;
end $$;

-- รูป: คนกรีดส่งได้เฉพาะแปลงที่ยังทำอยู่ และลบได้เฉพาะไฟล์ของตัวเองที่ไม่มีรายการไหนใช้ รูปที่เป็นหลักฐานจึงหายไม่ได้
create function private.spare_photo(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.agreements
      where tapper_id = auth.uid() and status = 'active' and plot_id::text = split_part(p_path, '/', 1))
    and not exists (select 1 from public.weigh_slips where photo_path = p_path)
    and not exists (select 1 from public.fertilizer_logs where p_path = any (photo_paths));
$$;

alter policy "อัปโหลดรูปใบชั่ง" on storage.objects
  with check (bucket_id = 'slips' and (select private.is_active())
    and exists (select 1 from public.plots p where p.id::text = (storage.foldername(storage.objects.name))[1]
      and (p.owner_id = (select auth.uid()) or private.tends_plot(p.id))));
alter policy "ลบรูปใบชั่ง" on storage.objects
  using (bucket_id = 'slips' and (select private.is_active()) and (
    exists (select 1 from public.plots p where p.owner_id = (select auth.uid())
      and p.id::text = (storage.foldername(storage.objects.name))[1])
    or (owner_id = (select auth.uid())::text and private.spare_photo(storage.objects.name))));
alter policy "ลบรูปใส่ปุ๋ย" on storage.objects
  using (bucket_id = 'fertilizer' and (select private.is_active()) and (
    exists (select 1 from public.plots p where p.owner_id = (select auth.uid())
      and p.id::text = (storage.foldername(storage.objects.name))[1])
    or (owner_id = (select auth.uid())::text and private.spare_photo(storage.objects.name))));

-- ปฏิทินของช่วงที่เคยทำ ยังเปิดดูได้
create function private.worked_on(p uuid, d date) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.agreements
    where plot_id = p and tapper_id = auth.uid() and status = 'ended' and d between start_date and end_date);
$$;
alter policy "ดูวันกรีด" on public.tapping_days
  using ((select private.is_active())
    and (private.owns_plot(plot_id) or private.tends_plot(plot_id) or private.worked_on(plot_id, tap_date)));

-- ชื่อคนของแต่ละแปลง คนที่เลิกงานแล้วเห็นเฉพาะเจ้าของกับคนที่เคยทำช่วงเดียวกัน
create or replace function public.plot_people()
returns table (plot_id uuid, person_id uuid, full_name text, agreement_id uuid, start_date date, end_date date)
language sql stable security definer set search_path = '' as $$
  select l.id, p.id, p.full_name, null::uuid, null::date, null::date
  from public.plots l join public.profiles p on p.id = l.owner_id
  where private.is_active() and (l.owner_id = auth.uid() or private.taps_plot(l.id))
  union all
  select a.plot_id, p.id, p.full_name, a.id, a.start_date, a.end_date
  from public.agreements a join public.profiles p on p.id = a.tapper_id
  where private.is_active() and a.status in ('active', 'ended') and (a.owner_id = auth.uid() or private.tends_plot(a.plot_id)
    or exists (select 1 from public.agreements m where m.plot_id = a.plot_id and m.tapper_id = auth.uid() and m.status = 'ended'
      and a.start_date <= m.end_date and coalesce(a.end_date, m.start_date) >= m.start_date))
  order by 5 nulls first, 3;
$$;

-- ---------- ประวัติ: ผู้ดูแลระบบตั้งรหัสผ่านใหม่ให้ใคร ----------
-- จดแค่ว่าตั้งให้ใครเมื่อไร ไม่เก็บตัวรหัส
alter table public.audit_log
  drop constraint audit_log_action_check,
  add constraint audit_log_action_check check (action in ('update', 'delete', 'backup', 'password'));

create or replace function public.admin_set_password(p_user uuid, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then raise exception 'เฉพาะผู้ดูแลระบบ'; end if;
  if p_user = auth.uid() then raise exception 'เปลี่ยนรหัสของตัวเองที่หน้าข้อมูลส่วนตัว'; end if;
  if length(p_password) < 8 or octet_length(p_password) > 72 then raise exception 'รหัสผ่านต้องยาว 8 ถึง 72 ตัว'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), updated_at = now()
  where id = p_user;
  if not found then raise exception 'ไม่พบผู้ใช้นี้'; end if;
  delete from auth.sessions where user_id = p_user; -- เครื่องที่ล็อกอินค้างไว้ต่ออายุไม่ได้ จะหลุดภายใน 1 ชั่วโมง
  perform private.write_audit('profiles', 'password', (select jsonb_build_object('full_name', full_name) from public.profiles where id = p_user));
end $$;

-- ---------- รันถึงไฟล์ไหนแล้ว ----------
-- หน้าเว็บใช้เตือนเมื่อยังไม่ได้รันไฟล์ล่าสุด (src/lib/schema.ts)
create function public.schema_version() returns int
language sql immutable set search_path = '' as $$ select 12 $$;

-- ---------- สิทธิ์เรียกฟังก์ชัน ----------
revoke execute on all functions in schema private from public;
grant execute on function private.tends_agreement(uuid), private.spare_photo(text), private.worked_on(uuid, date) to authenticated;
revoke execute on function public.schema_version() from public, anon;
grant execute on function public.schema_version() to authenticated;
