-- 006: ตำแหน่งแปลง (ใช้ดูพยากรณ์อากาศ) และบันทึกการใส่ปุ๋ย

-- ---------- ตำแหน่งแปลง ----------
alter table public.plots
  add column latitude numeric(8, 5) check (latitude between -90 and 90),
  add column longitude numeric(8, 5) check (longitude between -180 and 180),
  add column location_name text check (length(location_name) <= 200),
  add constraint plots_location_pair check ((latitude is null) = (longitude is null));
grant update (latitude, longitude, location_name) on public.plots to authenticated;

-- ---------- บันทึกการใส่ปุ๋ย ----------
-- เจ้าของและคนกรีดจดได้ทั้งคู่ ค่าปุ๋ยเก็บเป็นรายจ่าย (expense_id) จะได้ไม่นับซ้ำในรายงานกำไร
create table public.fertilizer_logs (
  id uuid primary key default gen_random_uuid(),
  plot_id uuid not null references public.plots (id),
  applied_on date not null,
  formula text not null check (length(trim(formula)) between 1 and 80),
  amount_kg numeric(10, 2) not null check (amount_kg > 0),
  next_due_on date,
  note text check (length(note) <= 500),
  created_by uuid not null references public.profiles (id),
  expense_id uuid unique references public.expenses (id) on delete set null,
  created_at timestamptz not null default now(),
  check (next_due_on is null or next_due_on > applied_on)
);
create index on public.fertilizer_logs (plot_id, applied_on);
create index on public.fertilizer_logs (created_by);

-- คนกรีดที่ข้อตกลงกับแปลงนี้ยังใช้งานอยู่
create function private.tends_plot(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.agreements
    where plot_id = p and tapper_id = auth.uid() and status = 'active');
$$;
revoke execute on function private.tends_plot(uuid) from public;
grant execute on function private.tends_plot(uuid) to authenticated;

alter table public.fertilizer_logs enable row level security;
revoke all on public.fertilizer_logs from anon, authenticated;
grant select on public.fertilizer_logs to authenticated;
create policy "ดูบันทึกปุ๋ย" on public.fertilizer_logs for select to authenticated
  using ((select private.is_active())
    and (private.owns_plot(plot_id) or private.tends_plot(plot_id) or created_by = (select auth.uid())));

-- ใส่หรือแก้ค่าปุ๋ย เฉพาะเจ้าของสวน
create function public.set_fertilizer_cost(p_log uuid, p_cost numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.fertilizer_logs; v_expense uuid;
begin
  select * into l from public.fertilizer_logs where id = p_log for update;
  if l.id is null or not private.is_active() or not private.owns_plot(l.plot_id) then
    raise exception 'เฉพาะเจ้าของสวนที่ใส่ค่าปุ๋ยได้';
  end if;
  if p_cost is null or p_cost <= 0 then raise exception 'ค่าปุ๋ยต้องมากกว่า 0'; end if;
  if l.expense_id is not null then
    update public.expenses set amount = p_cost where id = l.expense_id;
    return;
  end if;
  insert into public.expense_categories (name) values ('ปุ๋ย') on conflict (name) do nothing;
  insert into public.expenses (owner_id, plot_id, category_id, amount, spent_on, note)
  select auth.uid(), l.plot_id, c.id, p_cost, l.applied_on,
    l.formula || ' ' || trim_scale(l.amount_kg) || ' กก.'
  from public.expense_categories c where c.name = 'ปุ๋ย'
  returning id into v_expense;
  update public.fertilizer_logs set expense_id = v_expense where id = l.id;
end $$;

create function public.log_fertilizer(
  p_plot uuid, p_date date, p_formula text, p_kg numeric, p_remind_months int, p_note text, p_cost numeric
) returns void
language plpgsql security definer set search_path = '' as $$
declare v_log uuid;
begin
  if not private.is_active() or not (private.owns_plot(p_plot) or private.tends_plot(p_plot)) then
    raise exception 'ไม่มีสิทธิ์บันทึกในแปลงนี้';
  end if;
  if p_date > private.today() then raise exception 'บันทึกวันล่วงหน้าไม่ได้'; end if;
  if p_remind_months not between 1 and 24 then raise exception 'รอบเตือนไม่ถูกต้อง'; end if;
  insert into public.fertilizer_logs (plot_id, applied_on, formula, amount_kg, next_due_on, note, created_by)
  values (p_plot, p_date, trim(p_formula), p_kg, (p_date + make_interval(months => p_remind_months))::date, p_note, auth.uid())
  returning id into v_log;
  if p_cost is not null then perform public.set_fertilizer_cost(v_log, p_cost); end if;
end $$;

-- เจ้าของลบได้ทุกรายการในแปลง (ลบรายจ่ายที่ผูกไว้ด้วย)
-- คนกรีดที่ยังดูแลแปลงอยู่ลบได้เฉพาะที่ตัวเองจด และเจ้าของยังไม่ได้ใส่ค่าปุ๋ย
create function public.delete_fertilizer(p_log uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.fertilizer_logs; v_owner boolean;
begin
  select * into l from public.fertilizer_logs where id = p_log for update;
  v_owner := l.id is not null and private.owns_plot(l.plot_id);
  if l.id is null or not private.is_active()
    or not (v_owner or (l.created_by = auth.uid() and private.tends_plot(l.plot_id))) then
    raise exception 'ไม่มีสิทธิ์ลบรายการนี้';
  end if;
  if not v_owner and l.expense_id is not null then
    raise exception 'เจ้าของสวนใส่ค่าปุ๋ยแล้ว ให้เจ้าของเป็นคนลบ';
  end if;
  delete from public.fertilizer_logs where id = l.id;
  delete from public.expenses where id = l.expense_id;
end $$;

revoke execute on function public.set_fertilizer_cost(uuid, numeric), public.delete_fertilizer(uuid),
  public.log_fertilizer(uuid, date, text, numeric, int, text, numeric) from public, anon;
grant execute on function public.set_fertilizer_cost(uuid, numeric), public.delete_fertilizer(uuid),
  public.log_fertilizer(uuid, date, text, numeric, int, text, numeric) to authenticated;
