-- 001: ตารางทั้งหมดของระบบ
create schema if not exists private;

create type public.user_role as enum ('admin', 'owner', 'tapper');
create type public.user_status as enum ('active', 'suspended');
create type public.agreement_kind as enum ('share', 'daily');
create type public.agreement_status as enum ('pending', 'active', 'declined', 'ended');
create type public.tapping_status as enum ('planned', 'done', 'skipped');
create type public.product_type as enum ('latex', 'cup_lump', 'sheet', 'scrap');
create type public.slip_status as enum ('pending', 'confirmed');
create type public.payroll_status as enum ('unpaid', 'paid', 'received');

-- ผู้ใช้ (ต่อจาก auth.users ของ Supabase)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  phone text not null unique check (phone ~ '^0[0-9]{8,9}$'),
  role public.user_role not null default 'tapper',
  status public.user_status not null default 'active',
  created_at timestamptz not null default now()
);

-- แปลงยาง
create table public.plots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id),
  name text not null check (length(trim(name)) between 1 and 120),
  area_rai numeric(8, 2) not null check (area_rai > 0),
  planted_on date,
  tree_count integer check (tree_count > 0),
  note text,
  created_at timestamptz not null default now()
);

-- ข้อตกลงการจ้าง: แบ่งเปอร์เซ็นต์ หรือ รายวัน
-- เงื่อนไขแก้ย้อนหลังไม่ได้ ถ้าจะเปลี่ยนให้สิ้นสุดฉบับเดิมแล้วทำฉบับใหม่
create table public.agreements (
  id uuid primary key default gen_random_uuid(),
  plot_id uuid not null references public.plots (id),
  owner_id uuid not null references public.profiles (id),
  tapper_id uuid not null references public.profiles (id),
  kind public.agreement_kind not null,
  tapper_share_pct numeric(5, 2),
  daily_wage numeric(10, 2),
  start_date date not null,
  end_date date,
  status public.agreement_status not null default 'pending',
  created_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date),
  check (
    (kind = 'share' and tapper_share_pct > 0 and tapper_share_pct <= 100 and daily_wage is null)
    or (kind = 'daily' and daily_wage > 0 and tapper_share_pct is null)
  )
);
create unique index one_open_agreement on public.agreements (plot_id, tapper_id)
  where status in ('pending', 'active');

-- ใบสรุปค่าจ้าง
create table public.payrolls (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null references public.agreements (id),
  period_start date not null,
  period_end date not null,
  share_amount numeric(12, 2) not null default 0,
  days_worked integer not null default 0,
  daily_amount numeric(12, 2) not null default 0,
  advance_deducted numeric(12, 2) not null default 0,
  net_amount numeric(12, 2) generated always as (share_amount + daily_amount - advance_deducted) stored,
  status public.payroll_status not null default 'unpaid',
  paid_on date,
  received_at timestamptz,
  created_at timestamptz not null default now(),
  check (period_end >= period_start),
  check (advance_deducted <= share_amount + daily_amount)
);

-- วันกรีด (agreement_id ว่าง = เจ้าของกรีดเอง)
create table public.tapping_days (
  id uuid primary key default gen_random_uuid(),
  plot_id uuid not null references public.plots (id),
  agreement_id uuid references public.agreements (id),
  tap_date date not null,
  status public.tapping_status not null default 'planned',
  product public.product_type,
  note text,
  payroll_id uuid references public.payrolls (id) on delete set null,
  created_at timestamptz not null default now(),
  unique nulls not distinct (plot_id, agreement_id, tap_date)
);

-- ใบชั่ง: ยอดเงินและส่วนแบ่งคำนวณในฐานข้อมูล หน้าเว็บส่งมาแก้ไม่ได้
create table public.weigh_slips (
  id uuid primary key default gen_random_uuid(),
  plot_id uuid not null references public.plots (id),
  agreement_id uuid references public.agreements (id),
  sold_on date not null,
  product public.product_type not null,
  gross_kg numeric(10, 2) not null check (gross_kg > 0),
  tare_kg numeric(10, 2) not null default 0 check (tare_kg >= 0),
  drc_pct numeric(5, 2) check (drc_pct > 0 and drc_pct <= 100),
  price_per_kg numeric(10, 2) not null check (price_per_kg > 0),
  net_kg numeric(10, 2) not null,
  billable_kg numeric(10, 2) not null,
  total_amount numeric(12, 2) not null,
  tapper_amount numeric(12, 2) not null,
  owner_amount numeric(12, 2) not null,
  photo_path text,
  note text,
  status public.slip_status not null,
  created_by uuid not null references public.profiles (id),
  payroll_id uuid references public.payrolls (id) on delete set null,
  created_at timestamptz not null default now(),
  check (gross_kg > tare_kg),
  check (product <> 'latex' or drc_pct is not null),
  check (photo_path is null or photo_path like plot_id::text || '/%')
);

-- รายจ่าย
create table public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 80),
  is_active boolean not null default true
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id),
  plot_id uuid references public.plots (id),
  category_id uuid not null references public.expense_categories (id),
  amount numeric(12, 2) not null check (amount > 0),
  spent_on date not null,
  note text,
  created_at timestamptz not null default now()
);

-- เงินเบิกล่วงหน้า หักได้หลายรอบจนครบ
create table public.advances (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null references public.agreements (id),
  amount numeric(12, 2) not null check (amount > 0),
  paid_on date not null,
  note text,
  created_at timestamptz not null default now()
);

create table public.payroll_advances (
  payroll_id uuid not null references public.payrolls (id) on delete cascade,
  advance_id uuid not null references public.advances (id),
  amount numeric(12, 2) not null check (amount > 0),
  primary key (payroll_id, advance_id)
);

create index on public.plots (owner_id);
create index on public.agreements (owner_id);
create index on public.agreements (tapper_id);
create index on public.tapping_days (plot_id, tap_date);
create index on public.tapping_days (agreement_id);
create index on public.weigh_slips (plot_id, sold_on);
create index on public.weigh_slips (agreement_id);
create index on public.expenses (owner_id, spent_on);
create index on public.advances (agreement_id);
create index on public.payrolls (agreement_id);

insert into public.expense_categories (name) values
  ('ปุ๋ย'), ('ยาและสารเคมี'), ('อุปกรณ์กรีดยาง'), ('ตัดหญ้า'),
  ('แรงงานนอก'), ('น้ำมันและขนส่ง'), ('อื่นๆ');
