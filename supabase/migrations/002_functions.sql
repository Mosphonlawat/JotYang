-- 002: ฟังก์ชันคำนวณเงินและเปลี่ยนสถานะ

-- ---------- ตัวช่วยตรวจสิทธิ์ ----------
create function private.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'active');
$$;

create function private.has_role(r public.user_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = r and status = 'active');
$$;

create function private.owns_plot(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.plots where id = p and owner_id = auth.uid());
$$;

create function private.taps_plot(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.agreements
    where plot_id = p and tapper_id = auth.uid() and status <> 'declined');
$$;

create function private.in_agreement(a uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.agreements
    where id = a and auth.uid() in (owner_id, tapper_id));
$$;

create function private.is_tapper_of(a uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.agreements where id = a and tapper_id = auth.uid());
$$;

create function private.works_with(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.agreements
    where (owner_id = auth.uid() and tapper_id = other)
       or (tapper_id = auth.uid() and owner_id = other));
$$;

create function private.today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Bangkok')::date;
$$;

-- ตรวจว่าผู้ใช้บันทึกงานลงแปลง/ข้อตกลง ในวันนั้นได้
create function private.assert_can_record(p_plot uuid, p_agreement uuid, p_date date) returns void
language plpgsql stable security definer set search_path = '' as $$
declare a public.agreements;
begin
  if not private.is_active() then raise exception 'บัญชีนี้ใช้งานไม่ได้'; end if;
  if p_date > private.today() then raise exception 'บันทึกวันล่วงหน้าไม่ได้'; end if;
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

-- ---------- สมัครสมาชิก ----------
-- เลือกได้แค่เจ้าของหรือคนกรีด สมัครเป็น admin จากหน้าเว็บไม่ได้
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, phone, role) values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'phone',
    case when new.raw_user_meta_data ->> 'role' = 'owner' then 'owner' else 'tapper' end::public.user_role
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------- ใบชั่ง ----------
create function private.fill_weigh_slip() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a public.agreements;
begin
  perform private.assert_can_record(new.plot_id, new.agreement_id, new.sold_on);
  select * into a from public.agreements where id = new.agreement_id;
  new.created_by := auth.uid();
  new.payroll_id := null;
  new.net_kg := new.gross_kg - new.tare_kg;
  -- น้ำยางสดคิดเงินจากเนื้อยางแห้ง (% DRC)
  new.billable_kg := round(new.net_kg * coalesce(new.drc_pct, 100) / 100, 2);
  new.total_amount := round(new.billable_kg * new.price_per_kg, 2);
  new.tapper_amount := case when a.kind = 'share'
    then round(new.total_amount * a.tapper_share_pct / 100, 2) else 0 end;
  new.owner_amount := new.total_amount - new.tapper_amount;
  -- เจ้าของบันทึกเอง = ยืนยันแล้ว / คนกรีดบันทึก = รอเจ้าของยืนยัน
  new.status := case when private.owns_plot(new.plot_id) then 'confirmed' else 'pending' end::public.slip_status;
  return new;
end $$;

create trigger fill_weigh_slip before insert on public.weigh_slips
  for each row execute function private.fill_weigh_slip();

create function public.confirm_slip(p_slip uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.weigh_slips set status = 'confirmed'
  where id = p_slip and status = 'pending' and private.is_active() and private.owns_plot(plot_id);
  if not found then raise exception 'ยืนยันใบชั่งนี้ไม่ได้'; end if;
end $$;

-- ---------- ข้อตกลง ----------
create function public.create_agreement(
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
  insert into public.agreements (plot_id, owner_id, tapper_id, kind, tapper_share_pct, daily_wage, start_date)
  values (p_plot, auth.uid(), t, p_kind,
    case when p_kind = 'share' then p_rate end, case when p_kind = 'daily' then p_rate end, p_start)
  returning id into new_id;
  return new_id;
end $$;

create function public.respond_agreement(p_agreement uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.agreements
  set status = case when p_accept then 'active' else 'declined' end::public.agreement_status
  where id = p_agreement and tapper_id = auth.uid() and status = 'pending' and private.is_active();
  if not found then raise exception 'ตอบรับข้อตกลงนี้ไม่ได้'; end if;
end $$;

create function public.end_agreement(p_agreement uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.agreements
  set status = case when status = 'pending' then 'declined' else 'ended' end::public.agreement_status,
      end_date = greatest(start_date, private.today())
  where id = p_agreement and owner_id = auth.uid() and status in ('pending', 'active') and private.is_active();
  if not found then raise exception 'สิ้นสุดข้อตกลงนี้ไม่ได้'; end if;
  delete from public.tapping_days
  where agreement_id = p_agreement and status = 'planned' and tap_date > private.today();
end $$;

-- ---------- วันกรีด ----------
-- วางตารางแบบ กรีด n วัน เว้น m วัน
create function public.plan_tapping(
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
  insert into public.tapping_days (plot_id, agreement_id, tap_date)
  select p_plot, p_agreement, p_start + i
  from generate_series(0, p_end - p_start) as i
  where i % (p_tap + p_rest) < p_tap
  on conflict (plot_id, agreement_id, tap_date) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

create function public.log_tapping(
  p_plot uuid, p_agreement uuid, p_date date, p_product public.product_type, p_note text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_can_record(p_plot, p_agreement, p_date);
  insert into public.tapping_days as d (plot_id, agreement_id, tap_date, status, product, note)
  values (p_plot, p_agreement, p_date, 'done', p_product, p_note)
  on conflict (plot_id, agreement_id, tap_date) do update
    set status = 'done', product = excluded.product, note = excluded.note
    -- วันที่เจ้าของสั่งงดไว้ มีแต่เจ้าของที่เปลี่ยนกลับได้
    where d.payroll_id is null and (d.status <> 'skipped' or private.owns_plot(d.plot_id));
  if not found then raise exception 'วันนี้ถูกสั่งงดกรีดหรือคิดค่าจ้างไปแล้ว'; end if;
end $$;

create function public.skip_tapping(p_day uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.tapping_days set status = 'skipped', product = null
  where id = p_day and payroll_id is null and private.is_active() and private.owns_plot(plot_id);
  if not found then raise exception 'งดกรีดวันนี้ไม่ได้ อาจคิดค่าจ้างไปแล้ว'; end if;
end $$;

create function public.delete_tapping(p_day uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.tapping_days
  where id = p_day and payroll_id is null and private.is_active() and private.owns_plot(plot_id);
  if not found then raise exception 'ลบวันนี้ไม่ได้ อาจคิดค่าจ้างไปแล้ว'; end if;
end $$;

-- ---------- ค่าจ้าง ----------
-- รวมใบชั่งที่ยืนยันแล้ว + วันกรีดจริง ที่ยังไม่เคยคิดค่าจ้าง แล้วหักเงินเบิก (ไม่ให้ยอดสุทธิติดลบ)
create function public.create_payroll(p_agreement uuid, p_start date, p_end date) returns uuid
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

  update public.tapping_days set payroll_id = pid
  where agreement_id = a.id and tap_date between p_start and p_end and status = 'done' and payroll_id is null;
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

create function public.cancel_payroll(p_payroll uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.payrolls p using public.agreements a
  where p.id = p_payroll and a.id = p.agreement_id and a.owner_id = auth.uid()
    and p.status = 'unpaid' and private.is_active();
  if not found then raise exception 'ยกเลิกไม่ได้ จ่ายเงินไปแล้ว'; end if;
end $$;

create function public.pay_payroll(p_payroll uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.payrolls p set status = 'paid', paid_on = private.today() from public.agreements a
  where p.id = p_payroll and a.id = p.agreement_id and a.owner_id = auth.uid()
    and p.status = 'unpaid' and private.is_active();
  if not found then raise exception 'บันทึกการจ่ายไม่ได้'; end if;
end $$;

create function public.receive_payroll(p_payroll uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.payrolls p set status = 'received', received_at = now() from public.agreements a
  where p.id = p_payroll and a.id = p.agreement_id and a.tapper_id = auth.uid()
    and p.status = 'paid' and private.is_active();
  if not found then raise exception 'ยืนยันรับเงินไม่ได้'; end if;
end $$;

-- ---------- รายงาน ----------
-- ค่าจ้างนับตามวันที่เกิดงาน ไม่ใช่วันที่จ่ายเงิน และเงินเบิกไม่นับซ้ำเป็นรายจ่าย
create function private.ledger(p_year int)
returns table (d date, plot_id uuid, income numeric, wages numeric, expense numeric, kg numeric)
language sql stable security definer set search_path = '' as $$
  select s.sold_on, s.plot_id, s.total_amount, s.tapper_amount, 0::numeric, s.billable_kg
  from public.weigh_slips s join public.plots p on p.id = s.plot_id
  where p.owner_id = auth.uid() and s.status = 'confirmed' and extract(year from s.sold_on) = p_year
  union all
  select t.tap_date, t.plot_id, 0, a.daily_wage, 0, 0
  from public.tapping_days t join public.agreements a on a.id = t.agreement_id
  where a.owner_id = auth.uid() and a.kind = 'daily' and t.status = 'done' and extract(year from t.tap_date) = p_year
  union all
  select e.spent_on, e.plot_id, 0, 0, e.amount, 0
  from public.expenses e
  where e.owner_id = auth.uid() and extract(year from e.spent_on) = p_year;
$$;

create function public.report_monthly(p_year int)
returns table (month int, income numeric, wages numeric, expense numeric, profit numeric, kg numeric)
language sql stable security definer set search_path = '' as $$
  select m::int, coalesce(sum(l.income), 0), coalesce(sum(l.wages), 0), coalesce(sum(l.expense), 0),
    coalesce(sum(l.income - l.wages - l.expense), 0), coalesce(sum(l.kg), 0)
  from generate_series(1, 12) m left join private.ledger(p_year) l on extract(month from l.d) = m
  where private.is_active()
  group by m order by m;
$$;

create function public.report_plots(p_year int)
returns table (plot_id uuid, plot_name text, area_rai numeric, income numeric, wages numeric, expense numeric, profit numeric, kg numeric, kg_per_rai numeric)
language sql stable security definer set search_path = '' as $$
  select l.plot_id, coalesce(p.name, 'ค่าใช้จ่ายส่วนกลาง'), p.area_rai, sum(l.income), sum(l.wages), sum(l.expense),
    sum(l.income - l.wages - l.expense), sum(l.kg), round(sum(l.kg) / p.area_rai, 2)
  from private.ledger(p_year) l left join public.plots p on p.id = l.plot_id
  where private.is_active()
  group by l.plot_id, p.name, p.area_rai order by p.name nulls last;
$$;

-- ---------- ผู้ดูแลระบบ ----------
create function public.admin_set_status(p_user uuid, p_status public.user_status) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then raise exception 'เฉพาะผู้ดูแลระบบ'; end if;
  if p_user = auth.uid() then raise exception 'ระงับบัญชีตัวเองไม่ได้'; end if;
  update public.profiles set status = p_status where id = p_user;
end $$;

-- เห็นแค่จำนวนรวม ไม่เห็นตัวเงินของแต่ละสวน
create function public.admin_overview()
returns table (owners bigint, tappers bigint, suspended bigint, plots bigint, area_rai numeric, slips bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then raise exception 'เฉพาะผู้ดูแลระบบ'; end if;
  return query select
    (select count(*) from public.profiles where role = 'owner'),
    (select count(*) from public.profiles where role = 'tapper'),
    (select count(*) from public.profiles where status = 'suspended'),
    (select count(*) from public.plots),
    (select coalesce(sum(p.area_rai), 0) from public.plots p),
    (select count(*) from public.weigh_slips);
end $$;
