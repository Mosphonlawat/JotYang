-- 010: เข้าสู่ระบบด้วยเบอร์โทร + รหัสผ่าน หรือ Google

do $$ begin
  if to_regprocedure('public.has_password()') is not null then
    raise exception 'ไฟล์นี้รันไปแล้ว ไม่ต้องรันซ้ำ';
  elsif to_regclass('public.incomes') is null then
    raise exception 'รันไฟล์ 009_income_edit_profile.sql ก่อน แล้วค่อยรันไฟล์นี้';
  elsif not (has_table_privilege('auth.users', 'update') and has_table_privilege('auth.sessions', 'delete')) then
    raise exception 'บัญชีที่ใช้รันไม่มีสิทธิ์แก้ตารางล็อกอินของ Supabase ให้รันใน SQL Editor ด้วย role postgres';
  end if;
end $$;

create extension if not exists pgcrypto with schema extensions;

-- ---------- เบอร์ในโปรไฟล์ = เบอร์ที่ใช้เข้าสู่ระบบ ----------
-- Supabase เก็บเบอร์แบบสากล 0812345678 จึงเป็น 66812345678
create function private.sync_login_phone() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_phone text := '66' || substr(new.phone, 2);
begin
  -- เฉพาะบัญชีที่ยืนยันแล้ว ไม่อย่างนั้นคนที่เอาอีเมลของคนอื่นมาสมัครจะเข้าได้โดยไม่ต้องยืนยันอีเมล
  update auth.users set phone = v_phone, phone_confirmed_at = now()
  where id = new.id and phone is distinct from v_phone and confirmed_at is not null;
  return new;
end $$;
revoke execute on function private.sync_login_phone() from public;

create trigger sync_login_phone after insert or update of phone on public.profiles
  for each row execute function private.sync_login_phone();

-- บัญชีเดิมที่สมัครด้วยอีเมล เข้าด้วยเบอร์ในโปรไฟล์และรหัสผ่านเดิมได้เลย
update auth.users u set phone = '66' || substr(p.phone, 2), phone_confirmed_at = now()
from public.profiles p where p.id = u.id and u.phone is null and u.confirmed_at is not null;

-- ---------- บัญชีใหม่ ----------
-- สมัครด้วยเบอร์โทร: สร้างโปรไฟล์จากฟอร์มสมัครให้เลย
-- สมัครด้วย Google: ไม่มีเบอร์และบทบาท จึงยังไม่มีโปรไฟล์จนกว่าเจ้าตัวจะกรอกในหน้า /welcome
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.phone is null then return new; end if;
  insert into public.profiles (id, full_name, phone, role) values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    regexp_replace(new.phone, '^66', '0'),
    case when new.raw_user_meta_data ->> 'role' = 'owner' then 'owner' else 'tapper' end::public.user_role
  );
  return new;
end $$;

create function public.create_profile(p_full_name text, p_phone text, p_role public.user_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_role = 'admin' then raise exception 'เลือกเป็นเจ้าของสวนหรือคนกรีดยาง'; end if;
  if exists (select 1 from public.profiles where phone = p_phone and id <> auth.uid()) then
    raise exception 'เบอร์นี้มีบัญชีอยู่แล้ว กด "ใช้บัญชีอื่น" แล้วเข้าด้วยเบอร์โทรและรหัสผ่าน';
  end if;
  insert into public.profiles (id, full_name, phone, role) values (auth.uid(), p_full_name, p_phone, p_role)
  on conflict (id) do nothing; -- กดซ้ำได้ ไม่สร้างซ้ำ
end $$;

-- ---------- รหัสผ่าน ----------
-- คนที่เข้าด้วย Google อย่างเดียวจะยังไม่มีรหัสผ่าน หน้าข้อมูลส่วนตัวจึงให้ตั้งใหม่ได้โดยไม่ถามรหัสเดิม
create function public.has_password() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(encrypted_password, '') <> '' from auth.users where id = auth.uid();
$$;

-- ลืมรหัสผ่าน: ผู้ดูแลระบบตั้งรหัสใหม่ให้
create function public.admin_set_password(p_user uuid, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then raise exception 'เฉพาะผู้ดูแลระบบ'; end if;
  if p_user = auth.uid() then raise exception 'เปลี่ยนรหัสของตัวเองที่หน้าข้อมูลส่วนตัว'; end if;
  if length(p_password) < 8 or octet_length(p_password) > 72 then raise exception 'รหัสผ่านต้องยาว 8 ถึง 72 ตัว'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), updated_at = now()
  where id = p_user;
  if not found then raise exception 'ไม่พบผู้ใช้นี้'; end if;
  delete from auth.sessions where user_id = p_user; -- เครื่องที่ล็อกอินค้างไว้ต่ออายุไม่ได้ จะหลุดภายใน 1 ชั่วโมง
end $$;

-- ---------- สิทธิ์เรียกฟังก์ชัน ----------
revoke execute on function public.create_profile(text, text, public.user_role), public.has_password(),
  public.admin_set_password(uuid, text) from public, anon;
grant execute on function public.create_profile(text, text, public.user_role), public.has_password(),
  public.admin_set_password(uuid, text) to authenticated;
