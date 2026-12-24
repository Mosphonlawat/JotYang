-- 005: เชิญคนกรีดด้วยโค้ด / QR
-- โค้ดหนึ่งใช้ได้ครั้งเดียว อายุ 7 วัน และผูกกับเงื่อนไขค่าจ้างที่เจ้าของตั้งไว้

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[2-9A-HJ-NP-Z]{8}$'),
  plot_id uuid not null references public.plots (id) on delete cascade,
  owner_id uuid not null references public.profiles (id),
  kind public.agreement_kind not null,
  rate numeric(10, 2) not null check (rate > 0),
  start_date date not null,
  expires_at timestamptz not null default now() + interval '7 days',
  agreement_id uuid references public.agreements (id), -- มีค่า = ถูกใช้แล้ว
  created_at timestamptz not null default now(),
  check (kind = 'daily' or rate <= 100)
);
create index on public.invites (plot_id);
create index on public.invites (owner_id);

alter table public.invites enable row level security;
revoke all on public.invites from anon, authenticated;
grant select on public.invites to authenticated;
create policy "เจ้าของดูคำเชิญ" on public.invites for select to authenticated
  using ((select private.is_active()) and owner_id = (select auth.uid()));

-- สุ่ม 8 ตัวจาก 32 ตัวอักษรที่ไม่ชวนสับสน (ไม่มี 0 O 1 I)
create function private.new_invite_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', get_byte(b.bytes, i) % 32 + 1, 1), '')
  from (select decode(replace(gen_random_uuid()::text, '-', ''), 'hex') as bytes) b,
    unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) as i;
$$;
revoke execute on function private.new_invite_code() from public;

create function public.create_invite(p_plot uuid, p_kind public.agreement_kind, p_rate numeric, p_start date) returns text
language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if not private.has_role('owner') or not private.owns_plot(p_plot) then raise exception 'ไม่มีสิทธิ์ในแปลงนี้'; end if;
  if (select count(*) from public.invites
      where plot_id = p_plot and agreement_id is null and expires_at > now()) >= 5 then
    raise exception 'แปลงนี้มีโค้ดที่ยังไม่ได้ใช้ครบ 5 โค้ดแล้ว ยกเลิกโค้ดเก่าก่อน';
  end if;
  insert into public.invites (code, plot_id, owner_id, kind, rate, start_date)
  values (private.new_invite_code(), p_plot, auth.uid(), p_kind, p_rate, p_start)
  returning code into v_code;
  return v_code;
end $$;

create function public.cancel_invite(p_invite uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.invites
  where id = p_invite and owner_id = auth.uid() and agreement_id is null and private.is_active();
  if not found then raise exception 'ยกเลิกไม่ได้ โค้ดนี้อาจถูกใช้ไปแล้ว'; end if;
end $$;

-- คนกรีดดูรายละเอียดก่อนตัดสินใจ (คืนค่าว่างถ้าโค้ดใช้ไม่ได้)
create function public.preview_invite(p_code text)
returns table (plot_name text, area_rai numeric, owner_name text, owner_phone text, kind public.agreement_kind, rate numeric, start_date date, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.name, p.area_rai, o.full_name, o.phone, i.kind, i.rate, i.start_date, i.expires_at
  from public.invites i
  join public.plots p on p.id = i.plot_id
  join public.profiles o on o.id = i.owner_id and o.status = 'active'
  where i.code = p_code and i.agreement_id is null and i.expires_at > now() and private.has_role('tapper');
$$;

create function public.accept_invite(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.invites; v_agreement uuid;
begin
  if not private.has_role('tapper') then raise exception 'ต้องใช้บัญชีคนกรีดยางในการเข้าร่วมสวน'; end if;
  -- ล็อกแถวไว้ กันสองคนใช้โค้ดเดียวกันพร้อมกัน
  select * into i from public.invites where code = p_code for update;
  if i.id is null or i.agreement_id is not null or i.expires_at <= now()
    or not exists (select 1 from public.profiles where id = i.owner_id and status = 'active') then
    raise exception 'โค้ดนี้ใช้ไม่ได้ อาจหมดอายุหรือถูกใช้ไปแล้ว ขอโค้ดใหม่จากเจ้าของสวน';
  end if;
  if exists (select 1 from public.agreements
      where plot_id = i.plot_id and tapper_id = auth.uid() and status in ('pending', 'active')) then
    raise exception 'คุณมีข้อตกลงกับแปลงนี้อยู่แล้ว ดูได้ที่หน้าหลัก';
  end if;
  insert into public.agreements (plot_id, owner_id, tapper_id, kind, tapper_share_pct, daily_wage, start_date, status)
  values (i.plot_id, i.owner_id, auth.uid(), i.kind,
    case when i.kind = 'share' then i.rate end, case when i.kind = 'daily' then i.rate end, i.start_date, 'active')
  returning id into v_agreement;
  update public.invites set agreement_id = v_agreement where id = i.id;
end $$;

revoke execute on function public.create_invite(uuid, public.agreement_kind, numeric, date),
  public.cancel_invite(uuid), public.preview_invite(text), public.accept_invite(text) from public, anon;
grant execute on function public.create_invite(uuid, public.agreement_kind, numeric, date),
  public.cancel_invite(uuid), public.preview_invite(text), public.accept_invite(text) to authenticated;
