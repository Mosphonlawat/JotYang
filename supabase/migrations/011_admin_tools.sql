-- 011: แก้รายการที่คิดค่าจ้างแล้ว ประวัติแก้ไขและลบ และเครื่องมือของผู้ดูแลระบบ

do $$ begin
  if to_regclass('public.audit_log') is not null then
    raise exception 'ไฟล์นี้รันไปแล้ว ไม่ต้องรันซ้ำ';
  elsif to_regprocedure('public.has_password()') is null then
    raise exception 'รันไฟล์ 010_login.sql ก่อน แล้วค่อยรันไฟล์นี้';
  elsif not has_table_privilege('auth.users', 'delete') then
    raise exception 'บัญชีที่ใช้รันไม่มีสิทธิ์แก้ตารางล็อกอินของ Supabase ให้รันใน SQL Editor ด้วย role postgres';
  end if;
end $$;

-- ---------- ใบค่าจ้างที่ยังไม่จ่าย ----------
-- เรื่องที่กระทบค่าจ้างทำทีละรายการ กันสองคนแก้พร้อมกันแล้วยอดเพี้ยน (แต่ละรายการใช้เวลาไม่ถึงเสี้ยววินาที)
create function private.lock_payrolls() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(11);
  return null;
end $$;
create trigger lock_payrolls before insert or update or delete on public.payrolls for each statement execute function private.lock_payrolls();
create trigger lock_payrolls before insert or update or delete on public.weigh_slips for each statement execute function private.lock_payrolls();
create trigger lock_payrolls before insert or update or delete on public.tapping_workers for each statement execute function private.lock_payrolls();
create trigger lock_payrolls before insert or update or delete on public.advances for each statement execute function private.lock_payrolls();

-- ยอดตรงกับใบชั่ง วันกรีด และเงินเบิกในช่วงนั้นเสมอ เรียกทุกครั้งที่ข้อมูลเหล่านี้เปลี่ยน ใบที่จ่ายแล้วไม่แตะ
create function private.refresh_payrolls(p_agreement uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.agreements; v_open uuid[]; p public.payrolls; adv record;
  v_share numeric; v_days int; v_gross numeric; v_left numeric; v_take numeric;
begin
  select * into a from public.agreements where id = p_agreement;
  select array_agg(id) into v_open from public.payrolls where agreement_id = a.id and status = 'unpaid';
  if v_open is null then return; end if;

  -- แจกใบชั่งและวันกรีดให้ใบที่ช่วงวันที่ตรงกัน ใบที่ทำก่อนได้ก่อน แก้เฉพาะรายการที่เปลี่ยนใบ
  update public.weigh_slips s set payroll_id = t.target
  from (
    select distinct on (x.id) x.id, o.id as target
    from public.weigh_slips x left join public.payrolls o on o.id = any (v_open)
      and o.agreement_id = x.agreement_id and x.status = 'confirmed' and x.sold_on between o.period_start and o.period_end
    where x.payroll_id = any (v_open) or (x.agreement_id = a.id and x.payroll_id is null)
    order by x.id, o.created_at, o.id
  ) t
  where s.id = t.id and s.payroll_id is distinct from t.target;

  update public.tapping_workers w set payroll_id = t.target
  from (
    select distinct on (x.day_id) x.day_id, o.id as target
    from public.tapping_workers x join public.tapping_days d on d.id = x.day_id left join public.payrolls o on o.id = any (v_open)
      and d.status = 'done' and d.tap_date between o.period_start and o.period_end
    where x.agreement_id = a.id and (x.payroll_id is null or x.payroll_id = any (v_open))
    order by x.day_id, o.created_at, o.id
  ) t
  where w.day_id = t.day_id and w.agreement_id = a.id and w.payroll_id is distinct from t.target;

  delete from public.payroll_advances where payroll_id = any (v_open);

  for p in select * from public.payrolls where id = any (v_open) order by created_at, id loop
    select coalesce(sum(tapper_amount), 0) into v_share from public.weigh_slips where payroll_id = p.id;
    select count(*) into v_days from public.tapping_workers where payroll_id = p.id;
    v_gross := v_share + v_days * coalesce(a.daily_wage, 0);
    if v_gross = 0 then
      delete from public.payrolls where id = p.id; -- ไม่เหลืออะไรให้จ่ายแล้ว แจกใหม่ให้ใบที่เหลือ
      perform private.refresh_payrolls(p_agreement);
      return;
    end if;

    -- หักเงินเบิกก้อนเก่าก่อน ไม่ให้ยอดสุทธิติดลบ
    v_left := v_gross;
    for adv in
      select v.id, v.amount - coalesce((select sum(pa.amount) from public.payroll_advances pa where pa.advance_id = v.id), 0) as due
      from public.advances v where v.agreement_id = a.id and v.paid_on <= p.period_end
      order by v.paid_on, v.created_at
    loop
      v_take := least(adv.due, v_left);
      if v_take > 0 then
        insert into public.payroll_advances values (p.id, adv.id, v_take);
        v_left := v_left - v_take;
      end if;
    end loop;

    update public.payrolls
    set share_amount = v_share, days_worked = v_days, daily_amount = v_gross - v_share, advance_deducted = v_gross - v_left
    where id = p.id;
  end loop;
end $$;

create or replace function public.create_payroll(p_agreement uuid, p_start date, p_end date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare a public.agreements; pid uuid;
begin
  select * into a from public.agreements
  where id = p_agreement and owner_id = auth.uid() and status in ('active', 'ended');
  if a.id is null or not private.is_active() then raise exception 'ไม่มีสิทธิ์ทำค่าจ้างนี้'; end if;
  if p_end < p_start or p_end > private.today() then raise exception 'ช่วงวันที่ไม่ถูกต้อง'; end if;
  if exists (select 1 from public.weigh_slips where agreement_id = a.id
      and sold_on between p_start and p_end and status = 'pending') then
    raise exception 'ยังมีใบชั่งรอยืนยันในช่วงนี้ ยืนยันก่อนทำค่าจ้าง';
  end if;
  insert into public.payrolls (agreement_id, period_start, period_end) values (a.id, p_start, p_end) returning id into pid;
  perform private.refresh_payrolls(a.id);
  if not exists (select 1 from public.payrolls where id = pid) then
    raise exception 'ไม่มียอดค่าจ้างค้างในช่วงนี้ หรืออยู่ในใบที่ยังไม่จ่ายอยู่แล้ว';
  end if;
  return pid;
end $$;

create or replace function public.cancel_payroll(p_payroll uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_agreement uuid;
begin
  delete from public.payrolls p using public.agreements a
  where p.id = p_payroll and a.id = p.agreement_id and a.owner_id = auth.uid()
    and p.status = 'unpaid' and private.is_active()
  returning p.agreement_id into v_agreement;
  if not found then raise exception 'ยกเลิกไม่ได้ จ่ายเงินไปแล้ว'; end if;
  perform private.refresh_payrolls(v_agreement); -- เงินเบิกที่ใบนี้เคยหัก ไปหักในใบอื่นที่ยังไม่จ่าย
end $$;

-- กดจ่ายผิด หรือต้องแก้ใบชั่งที่จ่ายไปแล้ว
create function public.unpay_payroll(p_payroll uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_agreement uuid;
begin
  select a.id into v_agreement from public.payrolls p join public.agreements a on a.id = p.agreement_id
  where p.id = p_payroll and a.owner_id = auth.uid() and private.is_active();
  update public.payrolls set status = 'unpaid', paid_on = null, received_at = null
  where id = p_payroll and agreement_id = v_agreement and status <> 'unpaid';
  if not found then raise exception 'ยกเลิกการจ่ายไม่ได้'; end if;
  perform private.refresh_payrolls(v_agreement);
end $$;

-- ยังไม่อยู่ในใบค่าจ้าง หรืออยู่ในใบที่ยังไม่จ่าย
create function private.is_unpaid(p_payroll uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.payrolls where id = p_payroll and status <> 'unpaid');
$$;

create function private.payroll_source_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' and old.agreement_id is not null then
    perform private.refresh_payrolls(old.agreement_id);
    if not private.is_unpaid((to_jsonb(old) ->> 'payroll_id')::uuid) then
      raise exception 'จ่ายค่าจ้างไปแล้ว ยกเลิกการจ่ายก่อนจึงจะแก้ได้';
    end if;
  end if;
  if tg_op <> 'DELETE' and new.agreement_id is not null and (tg_op = 'INSERT' or new.agreement_id is distinct from old.agreement_id) then
    perform private.refresh_payrolls(new.agreement_id);
  end if;
  return null;
end $$;

create trigger refresh_payrolls
  after insert or delete or update of agreement_id, sold_on, product, gross_kg, tare_kg, drc_pct, price_per_kg, status on public.weigh_slips
  for each row execute function private.payroll_source_changed();
create trigger refresh_payrolls after insert or delete on public.tapping_workers
  for each row execute function private.payroll_source_changed();
create trigger refresh_payrolls after insert or delete or update of agreement_id, amount, paid_on on public.advances
  for each row execute function private.payroll_source_changed();

-- ใบชั่ง: เจ้าของแก้หรือลบได้จนกว่าจะจ่ายค่าจ้าง
alter policy "แก้ใบชั่ง" on public.weigh_slips
  using ((select private.is_active()) and private.is_unpaid(payroll_id)
    and (private.owns_plot(plot_id) or (created_by = (select auth.uid()) and status = 'pending')))
  with check (private.owns_plot(plot_id) or private.is_tapper_of(agreement_id));
alter policy "ลบใบชั่ง" on public.weigh_slips
  using ((select private.is_active()) and private.is_unpaid(payroll_id)
    and (private.owns_plot(plot_id) or (created_by = (select auth.uid()) and status = 'pending')));

-- เงินเบิก: เหมือนกัน ก่อนลบต้องเอาออกจากใบที่ยังไม่จ่ายก่อน
alter policy "แก้เงินเบิก" on public.advances
  using ((select private.is_active())
    and exists (select 1 from public.agreements a where a.id = agreement_id and a.owner_id = (select auth.uid()))
    and not exists (select 1 from public.payroll_advances pa where pa.advance_id = advances.id and not private.is_unpaid(pa.payroll_id)));

create function private.release_advance() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.payroll_advances where advance_id = old.id and private.is_unpaid(payroll_id);
  return old;
end $$;
create trigger release_advance before delete on public.advances for each row execute function private.release_advance();

-- ---------- ประวัติแก้ไขและลบ ----------
-- เก็บเป็นชื่อ ไม่ใช่รหัส และไม่ผูกกับตารางอื่น จึงอ่านได้แม้แปลงหรือบัญชีนั้นถูกลบไปแล้ว
create table public.audit_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor_id uuid,
  actor_name text not null,
  kind text not null, -- ชื่อตาราง
  action text not null check (action in ('update', 'delete', 'backup')),
  before jsonb, -- ค่าเดิมทั้งรายการ
  after jsonb -- เฉพาะช่องที่เปลี่ยน
);
create index on public.audit_log (created_at);

alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;
create policy "แอดมินดูประวัติ" on public.audit_log for select to authenticated using ((select private.has_role('admin')));

-- ตัดช่องที่ไม่ได้มาจากการกรอก (รหัส ยอดที่คำนวณ รอบกรีดที่มีประวัติของตัวเองอยู่แล้ว)
create function private.readable(r jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(
    r - array['id', 'created_at', 'owner_id', 'plot_id', 'agreement_id', 'category_id', 'created_by', 'payroll_id', 'expense_id', 'avatar',
      'net_kg', 'billable_kg', 'owner_amount', 'latitude', 'longitude', 'cycle_start', 'cycle_end', 'cycle_tap', 'cycle_rest',
      'recorded_by', 'recorded_at', 'was_planned', 'acid_done']
    || jsonb_build_object(
      'plot', (select name from public.plots where id = coalesce((r ->> 'plot_id')::uuid,
        (select plot_id from public.agreements where id = (r ->> 'agreement_id')::uuid))),
      'tapper', (select p.full_name from public.agreements a join public.profiles p on p.id = a.tapper_id where a.id = (r ->> 'agreement_id')::uuid),
      'category', (select name from public.expense_categories where id = (r ->> 'category_id')::uuid)));
$$;

create function private.write_audit(p_kind text, p_action text, p_before jsonb default null, p_after jsonb default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor_id, actor_name, kind, action, before, after)
  values (auth.uid(), coalesce((select full_name from public.profiles where id = auth.uid()), 'แก้ใน Supabase'), p_kind, p_action, p_before, p_after);
$$;

create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_before jsonb; v_after jsonb; v_changed jsonb;
begin
  if current_setting('app.quiet', true) = 'on' then return null; end if; -- ลบทั้งสวน จดเป็นรายการเดียว
  v_before := private.readable(to_jsonb(old));
  if tg_op = 'UPDATE' then
    v_after := private.readable(to_jsonb(new));
    select jsonb_object_agg(k, v_after -> k) into v_changed
    from jsonb_object_keys(v_before || v_after) k where v_before -> k is distinct from v_after -> k;
    if v_changed is null then return null; end if;
  end if;
  perform private.write_audit(tg_table_name, lower(tg_op), v_before, v_changed);
  return null;
end $$;

create trigger audit
  after delete or update of plot_id, agreement_id, sold_on, product, gross_kg, tare_kg, drc_pct, price_per_kg, photo_path, note on public.weigh_slips
  for each row execute function private.audit();
create trigger audit after update or delete on public.expenses for each row execute function private.audit();
create trigger audit after update or delete on public.incomes for each row execute function private.audit();
create trigger audit after update or delete on public.advances for each row execute function private.audit();
create trigger audit after update or delete on public.fertilizer_logs for each row execute function private.audit();
create trigger audit after update or delete on public.plots for each row execute function private.audit();
create trigger audit after update or delete on public.profiles for each row execute function private.audit();
create trigger audit after delete on public.payrolls for each row execute function private.audit();
create trigger audit_unpay after update of status on public.payrolls
  for each row when (new.status = 'unpaid' and old.status <> 'unpaid') execute function private.audit();

-- วันกรีด: นับเฉพาะวันที่จดไว้แล้ว และคนเดิมกดต่อกันภายใน 10 นาทีถือว่ายังจดไม่เสร็จ
create function private.is_settled(p_by uuid, p_at timestamptz) returns boolean
language sql stable set search_path = '' as $$
  select p_by is distinct from auth.uid() or coalesce(p_at < now() - interval '10 minutes', true);
$$;
create trigger audit after update on public.tapping_days
  for each row when (old.status <> 'planned' and private.is_settled(old.recorded_by, old.recorded_at)
    and ((old.status, old.skip_reason, old.shifted) is distinct from (new.status, new.skip_reason, new.shifted)
      or (old.note is not null and old.note is distinct from new.note)))
  execute function private.audit();
create trigger audit_delete after delete on public.tapping_days
  for each row when (old.status <> 'planned' and private.is_settled(old.recorded_by, old.recorded_at)) execute function private.audit();

-- ---------- วันกรีดที่คิดค่าจ้างแล้ว ----------
create or replace function private.is_paid(p_day uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tapping_workers where day_id = p_day and not private.is_unpaid(payroll_id));
$$;

create or replace function public.set_worker(p_day uuid, p_agreement uuid, p_here boolean) returns void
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
    if exists (select 1 from public.tapping_workers where day_id = p_day and agreement_id = p_agreement and not private.is_unpaid(payroll_id)) then
      raise exception 'จ่ายค่าจ้างของ%ไปแล้ว เอาชื่อออกไม่ได้', v_name;
    end if;
    delete from public.tapping_workers where day_id = p_day and agreement_id = p_agreement;
    v_changed := found;
    if v_changed and private.is_settled(d.recorded_by, d.recorded_at) then
      perform private.write_audit('tapping_days', 'update', private.readable(to_jsonb(d)) || jsonb_build_object('tapper', v_name), '{"tapper": null}');
    end if;
  end if;
  if v_changed then
    perform private.log_change(d.plot_id, d.tap_date, 'crew', case when p_here then 'out' else 'in' end,
      case when p_here then 'in' else 'out' end, jsonb_build_object('name', v_name));
  end if;
end $$;

-- ---------- ผู้ดูแลระบบดูได้ทุกสวน แต่แก้ไม่ได้ ----------
do $$
declare t text;
begin
  foreach t in array array['plots', 'agreements', 'payrolls', 'advances', 'weigh_slips', 'tapping_days', 'expenses', 'incomes', 'fertilizer_logs'] loop
    execute format('create policy "แอดมินดูได้ทุกสวน" on public.%I for select to authenticated using ((select private.has_role(''admin'')))', t);
  end loop;
end $$;
create policy "แอดมินดูรูปได้ทุกสวน" on storage.objects for select to authenticated
  using (bucket_id in ('slips', 'fertilizer') and (select private.has_role('admin')));
-- ลบได้เฉพาะรูปของแปลงที่ไม่มีแล้ว
create policy "แอดมินลบรูปที่ค้าง" on storage.objects for delete to authenticated
  using (bucket_id in ('slips', 'fertilizer') and (select private.has_role('admin'))
    and not exists (select 1 from public.plots p where p.id::text = (storage.foldername(storage.objects.name))[1]));

-- จดไว้ว่าใครดาวน์โหลดข้อมูลสำรองเมื่อไร หน้าแรกของผู้ดูแลใช้บอกว่าสำรองล่าสุดวันไหน
create function public.log_backup() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then raise exception 'เฉพาะผู้ดูแลระบบ'; end if;
  perform private.write_audit('backup', 'backup');
end $$;

-- ---------- ลบบัญชี ----------
-- ชื่อในใบชั่งและค่าจ้างเก่าต้องยังอยู่ จึงไม่ให้โปรไฟล์หายตามบัญชีล็อกอินไปเอง
alter table public.profiles
  drop constraint profiles_id_fkey,
  add column deleted_at timestamptz,
  alter column phone drop not null,
  add constraint phone_unless_deleted check (phone is not null or deleted_at is not null);

-- ทำงานทั้งตอนผู้ดูแลลบในเว็บและตอนลบใน Supabase Dashboard เบอร์ว่างให้สมัครใหม่ได้ทันที
create function private.handle_deleted_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.invites i using public.agreements a where a.id = i.agreement_id and a.tapper_id = old.id;
  delete from public.agreements where tapper_id = old.id;
  delete from public.profiles where id = old.id;
  return null;
exception when foreign_key_violation then
  -- มีงานอยู่ในสวน (ใบชั่ง วันกรีด ค่าจ้าง): เก็บชื่อไว้ให้สวนอ้างอิง
  update public.agreements
  set status = case when status = 'pending' then 'declined' else 'ended' end::public.agreement_status,
      end_date = greatest(start_date, private.today())
  where old.id in (tapper_id, owner_id) and status in ('pending', 'active');
  update public.profiles set phone = null, avatar = null, promptpay = null, status = 'suspended', deleted_at = now() where id = old.id;
  return null;
end $$;
create trigger on_auth_user_deleted after delete on auth.users for each row execute function private.handle_deleted_user();

-- คนกรีด: งานเก่ายังอยู่ในสวน / เจ้าของสวน: ข้อมูลของสวนถูกลบไปด้วยทั้งหมด
create function public.admin_delete_user(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_who jsonb; v_plots uuid[]; v_agreements uuid[];
begin
  if not private.has_role('admin') then raise exception 'เฉพาะผู้ดูแลระบบ'; end if;
  if p_user = auth.uid() then raise exception 'ลบบัญชีตัวเองไม่ได้'; end if;
  select private.readable(to_jsonb(p)) into v_who from public.profiles p where id = p_user;
  if v_who is null then raise exception 'ไม่พบบัญชีนี้ อาจถูกลบไปแล้ว'; end if;
  perform set_config('app.quiet', 'on', true);

  select array_agg(id) into v_plots from public.plots where owner_id = p_user;
  select array_agg(id) into v_agreements from public.agreements where owner_id = p_user;
  delete from public.payrolls where agreement_id = any (v_agreements);
  delete from public.advances where agreement_id = any (v_agreements);
  delete from public.weigh_slips where plot_id = any (v_plots);
  delete from public.fertilizer_logs where plot_id = any (v_plots);
  delete from public.tapping_days where plot_id = any (v_plots);
  delete from public.expenses where owner_id = p_user;
  delete from public.incomes where owner_id = p_user;
  delete from public.invites where owner_id = p_user;
  delete from public.agreements where owner_id = p_user;
  delete from public.plots where owner_id = p_user;

  delete from auth.users where id = p_user;
  if not found then delete from public.profiles where id = p_user; end if; -- เคยลบบัญชีใน Dashboard ไปก่อน เหลือแต่ข้อมูลสวน
  perform private.write_audit('profiles', 'delete', v_who);
end $$;

-- ใช้ดูว่าบัญชีไหนไม่ได้ใช้ และจะมีอะไรหายไปบ้างถ้าลบ
create function public.admin_users()
returns table (id uuid, last_sign_in_at timestamptz, plots bigint, slips bigint, days bigint, money bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then raise exception 'เฉพาะผู้ดูแลระบบ'; end if;
  return query select p.id, u.last_sign_in_at,
    (select count(*) from public.plots x where x.owner_id = p.id),
    (select count(*) from public.weigh_slips s join public.plots x on x.id = s.plot_id left join public.agreements a on a.id = s.agreement_id
      where p.id in (x.owner_id, a.tapper_id)),
    (select count(*) from public.tapping_days d join public.plots x on x.id = d.plot_id where d.status = 'done' and (x.owner_id = p.id
      or exists (select 1 from public.tapping_workers w join public.agreements a on a.id = w.agreement_id where w.day_id = d.id and a.tapper_id = p.id))),
    (select count(*) from public.expenses e where e.owner_id = p.id) + (select count(*) from public.incomes i where i.owner_id = p.id)
  from public.profiles p left join auth.users u on u.id = p.id;
end $$;

create or replace function public.admin_overview()
returns table (owners bigint, tappers bigint, suspended bigint, plots bigint, area_rai numeric, slips bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then raise exception 'เฉพาะผู้ดูแลระบบ'; end if;
  return query select
    (select count(*) from public.profiles where role = 'owner' and deleted_at is null),
    (select count(*) from public.profiles where role = 'tapper' and deleted_at is null),
    (select count(*) from public.profiles where status = 'suspended' and deleted_at is null),
    (select count(*) from public.plots),
    (select coalesce(sum(p.area_rai), 0) from public.plots p),
    (select count(*) from public.weigh_slips);
end $$;

-- โปรไฟล์ไม่ผูกกับบัญชีล็อกอินแล้ว จึงต้องเช็กเองว่าบัญชียังอยู่ (เครื่องที่ล็อกอินค้างไว้ยังส่งคำขอมาได้อีกพักหนึ่งหลังถูกลบ)
create or replace function public.create_profile(p_full_name text, p_phone text, p_role public.user_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_role = 'admin' then raise exception 'เลือกเป็นเจ้าของสวนหรือคนกรีดยาง'; end if;
  if not exists (select 1 from auth.users where id = auth.uid()) then
    raise exception 'บัญชีนี้ถูกลบแล้ว กด "ใช้บัญชีอื่น" แล้วเข้าใหม่อีกครั้ง';
  end if;
  if exists (select 1 from public.profiles where phone = p_phone and id <> auth.uid()) then
    raise exception 'เบอร์นี้มีบัญชีอยู่แล้ว กด "ใช้บัญชีอื่น" แล้วเข้าด้วยเบอร์โทรและรหัสผ่าน';
  end if;
  insert into public.profiles (id, full_name, phone, role) values (auth.uid(), p_full_name, p_phone, p_role)
  on conflict (id) do nothing; -- กดซ้ำได้ ไม่สร้างซ้ำ
end $$;

-- ---------- สิทธิ์เรียกฟังก์ชัน ----------
revoke execute on all functions in schema private from public;
grant execute on function private.is_unpaid(uuid) to authenticated;

revoke execute on function public.unpay_payroll(uuid), public.log_backup(), public.admin_delete_user(uuid), public.admin_users() from public, anon;
grant execute on function public.unpay_payroll(uuid), public.log_backup(), public.admin_delete_user(uuid), public.admin_users() to authenticated;
