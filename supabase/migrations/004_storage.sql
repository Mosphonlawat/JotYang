-- 004: ที่เก็บรูปใบชั่ง (ส่วนตัว ไม่เปิดสาธารณะ) เก็บเป็น <รหัสแปลง>/<ชื่อไฟล์>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('slips', 'slips', false, 2097152, array['image/jpeg']);

create policy "ดูรูปใบชั่ง" on storage.objects for select to authenticated
  using (bucket_id = 'slips' and (select private.is_active()) and (
    exists (select 1 from public.plots p where p.owner_id = (select auth.uid())
      and p.id::text = (storage.foldername(storage.objects.name))[1])
    or owner_id = (select auth.uid())::text
    or exists (select 1 from public.weigh_slips s where s.photo_path = storage.objects.name)));

create policy "อัปโหลดรูปใบชั่ง" on storage.objects for insert to authenticated
  with check (bucket_id = 'slips' and (select private.is_active())
    and exists (select 1 from public.plots p where p.id::text = (storage.foldername(storage.objects.name))[1]));

create policy "ลบรูปใบชั่ง" on storage.objects for delete to authenticated
  using (bucket_id = 'slips' and (select private.is_active()) and (
    exists (select 1 from public.plots p where p.owner_id = (select auth.uid())
      and p.id::text = (storage.foldername(storage.objects.name))[1])
    or owner_id = (select auth.uid())::text));
