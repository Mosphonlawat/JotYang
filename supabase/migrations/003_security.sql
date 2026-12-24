-- 003: สิทธิ์การเข้าถึง (RLS) ใครเห็นและแก้อะไรได้

alter table public.profiles enable row level security;
alter table public.plots enable row level security;
alter table public.agreements enable row level security;
alter table public.payrolls enable row level security;
alter table public.tapping_days enable row level security;
alter table public.weigh_slips enable row level security;
alter table public.expense_categories enable row level security;
alter table public.expenses enable row level security;
alter table public.advances enable row level security;
alter table public.payroll_advances enable row level security;

-- ปิดทั้งหมดก่อน แล้วเปิดเฉพาะที่ใช้ (คนที่ไม่ล็อกอินเข้าไม่ได้เลย)
revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant insert (name, area_rai, planted_on, tree_count, note),
      update (name, area_rai, planted_on, tree_count, note), delete on public.plots to authenticated;
grant insert (plot_id, agreement_id, sold_on, product, gross_kg, tare_kg, drc_pct, price_per_kg, photo_path, note),
      delete on public.weigh_slips to authenticated;
grant insert (name, is_active), update (name, is_active) on public.expense_categories to authenticated;
grant insert (plot_id, category_id, amount, spent_on, note), delete on public.expenses to authenticated;
grant insert (agreement_id, amount, paid_on, note), delete on public.advances to authenticated;

create policy "ดูโปรไฟล์" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.has_role('admin'))
    or ((select private.is_active()) and private.works_with(id)));
create policy "แก้โปรไฟล์ตัวเอง" on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select private.is_active()))
  with check (id = (select auth.uid()));

create policy "ดูแปลง" on public.plots for select to authenticated
  using ((select private.is_active()) and (owner_id = (select auth.uid()) or private.taps_plot(id)));
create policy "เพิ่มแปลง" on public.plots for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select private.has_role('owner')));
create policy "แก้แปลง" on public.plots for update to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_active()))
  with check (owner_id = (select auth.uid()));
create policy "ลบแปลง" on public.plots for delete to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_active()));

create policy "ดูข้อตกลง" on public.agreements for select to authenticated
  using ((select private.is_active()) and (select auth.uid()) in (owner_id, tapper_id));

create policy "ดูวันกรีด" on public.tapping_days for select to authenticated
  using ((select private.is_active()) and (private.owns_plot(plot_id) or private.is_tapper_of(agreement_id)));

create policy "ดูใบชั่ง" on public.weigh_slips for select to authenticated
  using ((select private.is_active()) and (private.owns_plot(plot_id) or private.is_tapper_of(agreement_id)));
create policy "บันทึกใบชั่ง" on public.weigh_slips for insert to authenticated
  with check ((select private.is_active()) and (private.owns_plot(plot_id) or private.is_tapper_of(agreement_id)));
create policy "ลบใบชั่ง" on public.weigh_slips for delete to authenticated
  using ((select private.is_active()) and payroll_id is null
    and (private.owns_plot(plot_id) or (created_by = (select auth.uid()) and status = 'pending')));

create policy "ดูหมวด" on public.expense_categories for select to authenticated using ((select private.is_active()));
create policy "เพิ่มหมวด" on public.expense_categories for insert to authenticated
  with check ((select private.has_role('admin')));
create policy "แก้หมวด" on public.expense_categories for update to authenticated
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

create policy "ดูรายจ่าย" on public.expenses for select to authenticated
  using ((select private.is_active()) and owner_id = (select auth.uid()));
create policy "เพิ่มรายจ่าย" on public.expenses for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select private.has_role('owner'))
    and (plot_id is null or private.owns_plot(plot_id)));
create policy "ลบรายจ่าย" on public.expenses for delete to authenticated
  using ((select private.is_active()) and owner_id = (select auth.uid()));

create policy "ดูเงินเบิก" on public.advances for select to authenticated
  using ((select private.is_active()) and private.in_agreement(agreement_id));
create policy "เพิ่มเงินเบิก" on public.advances for insert to authenticated
  with check ((select private.is_active()) and exists (select 1 from public.agreements a
    where a.id = agreement_id and a.owner_id = (select auth.uid()) and a.status in ('active', 'ended')));
-- ถ้าหักไปแล้ว foreign key จะกันไม่ให้ลบ
create policy "ลบเงินเบิก" on public.advances for delete to authenticated
  using ((select private.is_active()) and exists (select 1 from public.agreements a
    where a.id = agreement_id and a.owner_id = (select auth.uid())));

create policy "ดูค่าจ้าง" on public.payrolls for select to authenticated
  using ((select private.is_active()) and private.in_agreement(agreement_id));
create policy "ดูการหักเงินเบิก" on public.payroll_advances for select to authenticated
  using (exists (select 1 from public.payrolls p where p.id = payroll_id));

-- ฟังก์ชัน
grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public;
grant execute on function private.is_active(), private.has_role(public.user_role), private.owns_plot(uuid),
  private.taps_plot(uuid), private.in_agreement(uuid), private.is_tapper_of(uuid), private.works_with(uuid) to authenticated;

do $$
declare f text;
begin
  foreach f in array array[
    'confirm_slip(uuid)',
    'create_agreement(uuid,text,public.agreement_kind,numeric,date)',
    'respond_agreement(uuid,boolean)', 'end_agreement(uuid)',
    'plan_tapping(uuid,uuid,date,date,int,int)',
    'log_tapping(uuid,uuid,date,public.product_type,text)',
    'skip_tapping(uuid)', 'delete_tapping(uuid)',
    'create_payroll(uuid,date,date)', 'cancel_payroll(uuid)', 'pay_payroll(uuid)', 'receive_payroll(uuid)',
    'report_monthly(int)', 'report_plots(int)',
    'admin_set_status(uuid,public.user_status)', 'admin_overview()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
