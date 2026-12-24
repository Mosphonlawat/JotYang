-- 013: แนบสลิปโอนเงินในใบสรุปค่าจ้าง เจ้าของเป็นคนแนบ (ไม่บังคับ) คนกรีดเปิดดูของตัวเองได้

do $$ begin
  if to_regprocedure('public.schema_version()') is null then
    raise exception 'รันไฟล์ 012_access_rules.sql ก่อน แล้วค่อยรันไฟล์นี้';
  elsif public.schema_version() >= 13 then
    raise exception 'ไฟล์นี้รันไปแล้ว ไม่ต้องรันซ้ำ';
  end if;
end $$;

alter table public.payrolls
  add column photo_paths text[] not null default '{}' check (cardinality(photo_paths) <= 4); -- รูปสลิป

-- แนบ เปลี่ยน หรือเอาออกได้ทั้งก่อนและหลังจ่าย ยกเลิกการจ่ายแล้วสลิปยังอยู่กับใบเดิม
create function public.set_payroll_photos(p_payroll uuid, p_photos text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare v_plot uuid;
begin
  select a.plot_id into v_plot from public.payrolls p join public.agreements a on a.id = p.agreement_id
  where p.id = p_payroll and a.owner_id = auth.uid() and private.is_active();
  if v_plot is null then raise exception 'แนบสลิปในใบนี้ไม่ได้'; end if;
  if cardinality(p_photos) > 4 then raise exception 'แนบได้ไม่เกิน 4 รูป'; end if;
  -- รูปต้องอยู่ในโฟลเดอร์ของแปลงนั้น กันการชี้ไปที่รูปของสวนอื่น
  if exists (select 1 from unnest(p_photos) x where (x like v_plot::text || '/%') is not true) then
    raise exception 'รูปไม่ถูกต้อง';
  end if;
  update public.payrolls set photo_paths = coalesce(p_photos, '{}') where id = p_payroll;
end $$;

-- บันทึกว่าจ่ายแล้วพร้อมสลิปในครั้งเดียว ไม่ส่งรูปมา = คงสลิปเดิมไว้
drop function public.pay_payroll(uuid);
create function public.pay_payroll(p_payroll uuid, p_photos text[] default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_photos is not null then perform public.set_payroll_photos(p_payroll, p_photos); end if;
  update public.payrolls p set status = 'paid', paid_on = private.today() from public.agreements a
  where p.id = p_payroll and a.id = p.agreement_id and a.owner_id = auth.uid()
    and p.status = 'unpaid' and private.is_active();
  if not found then raise exception 'บันทึกการจ่ายไม่ได้'; end if;
end $$;

-- สลิปที่เคยแนบแล้วถูกเปลี่ยนหรือเอาออก ขึ้นในประวัติของผู้ดูแลระบบ
create trigger audit_photos after update of photo_paths on public.payrolls
  for each row when (not old.photo_paths <@ new.photo_paths) execute function private.audit();

-- ---------- ที่เก็บสลิป (ส่วนตัว) เก็บเป็น <รหัสแปลง>/<ชื่อไฟล์> ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payroll', 'payroll', false, 2097152, array['image/jpeg']);

-- เจ้าของเห็นทุกไฟล์ของแปลงตัวเอง คนกรีดเห็นเฉพาะสลิปในใบของตัวเอง ไม่เห็นของคนอื่นที่ทำแปลงเดียวกัน
create function private.sees_transfer(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.plots where owner_id = auth.uid() and id::text = split_part(p_path, '/', 1))
    or exists (select 1 from public.payrolls p join public.agreements a on a.id = p.agreement_id
      where a.tapper_id = auth.uid() and p_path = any (p.photo_paths));
$$;
-- เจ้าของส่งและลบได้เฉพาะไฟล์ที่ไม่มีใบไหนใช้ สลิปที่แนบแล้วจึงหายไปโดยไม่มีประวัติไม่ได้
create function private.spare_transfer(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.plots where owner_id = auth.uid() and id::text = split_part(p_path, '/', 1))
    and not exists (select 1 from public.payrolls where p_path = any (photo_paths));
$$;

create policy "ดูสลิปโอนเงิน" on storage.objects for select to authenticated
  using (bucket_id = 'payroll' and (select private.is_active()) and private.sees_transfer(name));
create policy "แนบสลิปโอนเงิน" on storage.objects for insert to authenticated
  with check (bucket_id = 'payroll' and (select private.is_active()) and private.spare_transfer(name));
create policy "ลบสลิปโอนเงิน" on storage.objects for delete to authenticated
  using (bucket_id = 'payroll' and (select private.is_active()) and private.spare_transfer(name));

alter policy "แอดมินดูรูปได้ทุกสวน" on storage.objects
  using (bucket_id in ('slips', 'fertilizer', 'payroll') and (select private.has_role('admin')));
alter policy "แอดมินลบรูปที่ค้าง" on storage.objects
  using (bucket_id in ('slips', 'fertilizer', 'payroll') and (select private.has_role('admin'))
    and not exists (select 1 from public.plots p where p.id::text = (storage.foldername(storage.objects.name))[1]));

-- ---------- เลขไฟล์ล่าสุดและสิทธิ์เรียกฟังก์ชัน ----------
create or replace function public.schema_version() returns int
language sql immutable set search_path = '' as $$ select 13 $$;

revoke execute on function private.sees_transfer(text), private.spare_transfer(text) from public;
grant execute on function private.sees_transfer(text), private.spare_transfer(text) to authenticated;
revoke execute on function public.set_payroll_photos(uuid, text[]), public.pay_payroll(uuid, text[]) from public, anon;
grant execute on function public.set_payroll_photos(uuid, text[]), public.pay_payroll(uuid, text[]) to authenticated;
