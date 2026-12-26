-- 014: แจ้งเตือนเด้งบนมือถือและคอม
-- รันแล้วจะได้รหัสหนึ่งบรรทัดในช่องผลลัพธ์ คัดลอกไปใส่ CRON_SECRET ใน Vercel (วิธีอยู่ใน README หัวข้อ "แจ้งเตือน") อย่าส่งให้ใคร

do $$ begin
  if to_regprocedure('public.schema_version()') is null or public.schema_version() < 13 then
    raise exception 'รันไฟล์ 013_payroll_photos.sql ก่อน แล้วค่อยรันไฟล์นี้';
  elsif public.schema_version() >= 14 then
    raise exception 'ไฟล์นี้รันไปแล้ว ไม่ต้องรันซ้ำ';
  end if;
end $$;

-- ---------- เครื่องที่เปิดรับแจ้งเตือน ----------
-- หนึ่งแถวต่อหนึ่งเบราว์เซอร์ endpoint = ที่อยู่ที่ใช้ส่งไปเครื่องนั้น รับเฉพาะของผู้ให้บริการจริง เว็บจะได้ไม่ถูกหลอกให้ส่งข้อมูลไปที่อื่น
create table public.push_devices (
  endpoint text primary key check (length(endpoint) <= 1000
    and endpoint ~ '^https://([a-z0-9-]+\.)*(googleapis\.com|google\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)/'),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  created_at timestamptz not null default now()
);
create index on public.push_devices (user_id);

-- รหัสที่เว็บใช้ยืนยันว่าเป็นเว็บของเราเอง เก็บแค่ค่าที่ย้อนกลับไม่ได้ และจำว่าเตือนตอนเย็นไปแล้วถึงวันไหน
create table private.push_setup (
  only_row boolean primary key default true check (only_row),
  key_hash text not null,
  reminded_on date
);

-- อ่านและแก้ผ่านฟังก์ชันด้านล่างเท่านั้น
alter table public.push_devices enable row level security;
alter table private.push_setup enable row level security;
revoke all on public.push_devices, private.push_setup from anon, authenticated;

create function private.hash_key(p_key text) returns text
language sql immutable set search_path = '' as $$ select encode(sha256(convert_to(p_key, 'UTF8')), 'hex') $$;

create function private.is_push_server(p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.push_setup where key_hash = private.hash_key(p_key));
$$;

-- ทำรหัสใหม่ (ใช้เมื่อลืมคัดลอก หรือรหัสหลุด) เครื่องที่เปิดไว้ผูกกับรหัสเดิม ทุกคนต้องกดเปิดแจ้งเตือนใหม่
create function private.new_push_key() returns text
language plpgsql security definer set search_path = '' as $$
declare v_key text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  insert into private.push_setup (key_hash) values (private.hash_key(v_key))
  on conflict (only_row) do update set key_hash = excluded.key_hash;
  delete from public.push_devices;
  return v_key;
end $$;

-- ---------- เปิดและปิดในเครื่องนี้ ----------
create function public.save_push(p_key text, p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active() then raise exception 'ไม่มีสิทธิ์ทำรายการนี้'; end if;
  if not private.is_push_server(p_key) then
    raise exception 'รหัส CRON_SECRET ใน Vercel ไม่ตรงกับฐานข้อมูล ให้ผู้ดูแลเว็บดู README หัวข้อ "แจ้งเตือน"';
  end if;
  insert into public.push_devices (endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now(); -- เครื่องเดิมแต่คนละบัญชี
  -- คนละไม่เกิน 10 เครื่อง เกินแล้วเครื่องเก่าสุดหลุด
  delete from public.push_devices where endpoint in
    (select endpoint from public.push_devices where user_id = auth.uid() order by created_at desc, endpoint offset 10);
end $$;

-- เจ้าของเครื่องกดปิด หรือเว็บส่งแล้วพบว่าเครื่องนั้นเลิกรับไปแล้ว
create function public.drop_push(p_endpoints text[], p_key text default null) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_devices where endpoint = any (p_endpoints) and (user_id = auth.uid() or private.is_push_server(p_key));
$$;

-- ---------- ส่งหาใคร ----------
-- p_agreement = คู่สัญญาของข้อตกลงนั้น, p_plot = ทุกคนที่ทำงานแปลงนั้นอยู่ ไม่รวมคนที่เพิ่งจดเอง
create function public.push_targets(p_key text, p_plot uuid default null, p_agreement uuid default null)
returns table (endpoint text, p256dh text, auth text, role public.user_role)
language sql stable security definer set search_path = '' as $$
  with people as (
    select a.owner_id, a.tapper_id from public.agreements a
    where a.id = p_agreement and auth.uid() in (a.owner_id, a.tapper_id)
    union all
    select l.owner_id, a.tapper_id from public.plots l left join public.agreements a on a.plot_id = l.id and a.status = 'active'
    where l.id = p_plot and (private.owns_plot(l.id) or private.taps_plot(l.id))
  )
  select d.endpoint, d.p256dh, d.auth, p.role
  from public.push_devices d join public.profiles p on p.id = d.user_id
  where private.is_push_server(p_key) and p.status = 'active' and p.id <> auth.uid()
    and p.id in (select owner_id from people union select tapper_id from people);
$$;

-- ข้อมูลสำหรับเตือนตอนเย็น วันละครั้ง (Vercel อาจเรียกซ้ำ) ว่าง = รหัสผิดหรือวันนี้เตือนไปแล้ว
create function public.evening_push(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_today date := private.today(); v_plots uuid[];
begin
  update private.push_setup set reminded_on = v_today
  where key_hash = private.hash_key(p_key) and reminded_on is distinct from v_today;
  if not found then return null; end if;

  select array_agg(l.id) into v_plots from public.plots l where exists (
    select 1 from public.push_devices d where d.user_id = l.owner_id or d.user_id in
      (select tapper_id from public.agreements where plot_id = l.id and status = 'active'));
  return jsonb_build_object(
    'plots', (select coalesce(jsonb_agg(to_jsonb(l)), '[]') from public.plots l where l.id = any (v_plots)),
    'days', (select coalesce(jsonb_agg(to_jsonb(d) || jsonb_build_object('plot', jsonb_build_object('name', l.name))), '[]')
      from public.tapping_days d join public.plots l on l.id = d.plot_id where d.plot_id = any (v_plots) and d.tap_date in (v_today, v_today + 1)),
    'shifts', (select coalesce(jsonb_agg(jsonb_build_object('plot_id', plot_id, 'tap_date', tap_date)), '[]')
      from public.tapping_days where plot_id = any (v_plots) and shifted),
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth, 'role', p.role, 'plots',
        array(select l.id from public.plots l where l.id = any (v_plots) and (l.owner_id = p.id or exists (
          select 1 from public.agreements a where a.plot_id = l.id and a.tapper_id = p.id and a.status = 'active' and a.start_date <= v_today + 1))))), '[]')
      from public.push_devices d join public.profiles p on p.id = d.user_id where p.status = 'active'));
end $$;

-- ---------- เลขไฟล์ล่าสุดและสิทธิ์เรียกฟังก์ชัน ----------
create or replace function public.schema_version() returns int
language sql immutable set search_path = '' as $$ select 14 $$;

revoke execute on function private.hash_key(text), private.is_push_server(text), private.new_push_key() from public;
revoke execute on function public.save_push(text, text, text, text), public.drop_push(text[], text), public.push_targets(text, uuid, uuid), public.evening_push(text) from public, anon, authenticated;
grant execute on function public.save_push(text, text, text, text), public.drop_push(text[], text), public.push_targets(text, uuid, uuid) to authenticated;
-- ตอนเย็น Vercel เป็นคนเรียก ไม่มีใครล็อกอิน จึงเปิดให้เรียกได้ แต่ต้องมีรหัส
grant execute on function public.drop_push(text[], text), public.evening_push(text) to anon;

select private.new_push_key() as "ค่าของ CRON_SECRET";
