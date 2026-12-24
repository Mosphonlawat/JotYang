export type Role = "admin" | "owner" | "tapper";
export type AgreementKind = "share" | "daily";
export type AgreementStatus = "pending" | "active" | "declined" | "ended";
export type TappingStatus = "planned" | "done" | "skipped";
export type ProductType = "latex" | "cup_lump" | "sheet" | "scrap";
export type SkipReason = "rain" | "rest" | "busy" | "other";
export type SlipStatus = "pending" | "confirmed";
export type PayrollStatus = "unpaid" | "paid" | "received";

export type Profile = {
  id: string;
  full_name: string;
  phone: string;
  role: Role;
  status: "active" | "suspended";
  created_at: string;
  // ช่องจากไฟล์ SQL 009 (ไม่มีเลย = ยังไม่ได้รัน)
  avatar?: string | null; // รูปย่อแบบ data URL
  promptpay?: string | null;
  farm_name?: string | null;
  address?: string | null;
  deleted_at?: string | null; // จากไฟล์ SQL 011 มีค่า = ลบบัญชีแล้ว เหลือชื่อไว้ให้งานเก่าอ้างอิง
};

// จำนวนข้อมูลของแต่ละบัญชี ให้ผู้ดูแลระบบดูก่อนลบ
export type UserActivity = { id: string; last_sign_in_at: string | null; plots: number; slips: number; days: number; money: number };

// ประวัติแก้ไขและลบ before = ค่าเดิมทั้งรายการ, after = เฉพาะช่องที่เปลี่ยน
export type AuditEntry = {
  id: number;
  created_at: string;
  actor_name: string;
  kind: string;
  action: "update" | "delete" | "backup" | "password";
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
};

export type Plot = {
  id: string;
  owner_id: string;
  name: string;
  area_rai: number;
  planted_on: string | null;
  tree_count: number | null;
  note: string | null;
  latitude: number | null;
  longitude: number | null;
  location_name: string | null;
  product?: ProductType | null; // ประเภทยางของแปลง (ไม่มีช่องนี้เลย = ยังไม่ได้รันไฟล์ SQL 007)
  // รอบกรีด เช่น กรีด 2 เว้น 1 (ไม่มีช่องนี้เลย = ยังไม่ได้รันไฟล์ SQL 008)
  cycle_start?: string | null;
  cycle_end?: string | null; // ว่าง = วางต่อไปเรื่อย ๆ
  cycle_tap?: number | null;
  cycle_rest?: number | null;
};

// phone ว่าง = บัญชีนั้นถูกลบไปแล้ว เหลือแต่ชื่อ
type Person = Pick<Profile, "full_name" | "promptpay"> & { phone: string | null };

// อยู่ในใบค่าจ้างไหน และใบนั้นจ่ายหรือยัง (payroll ว่าง = เป็นใบของคนอื่น มองไม่เห็น)
export type InPayroll = { payroll_id: string | null; payroll?: { status: PayrollStatus } | null };

export type Agreement = {
  id: string;
  plot_id: string;
  kind: AgreementKind;
  tapper_share_pct: number | null;
  daily_wage: number | null;
  start_date: string;
  end_date: string | null;
  status: AgreementStatus;
  offer_phone?: string | null; // เบอร์ที่เจ้าของพิมพ์ตอนส่งข้อตกลง
  plot: Pick<Plot, "name" | "area_rai">;
  tapper: Person | null; // เจ้าของเห็นหลังคนกรีดตอบรับแล้ว
  owner: Person;
};

export type Invite = {
  id: string;
  code: string;
  plot_id: string;
  kind: AgreementKind;
  rate: number;
  start_date: string;
  expires_at: string;
  plot: { name: string };
};

export type InvitePreview = Pick<Invite, "kind" | "rate" | "start_date" | "expires_at"> & {
  farm_name?: string | null;
  address?: string | null;
  plot_name: string;
  area_rai: number;
  owner_name: string;
  owner_phone: string;
};

// หนึ่งแปลงหนึ่งวันมีรายการเดียว เจ้าของกับคนกรีดใช้ร่วมกัน
export type TappingDay = {
  id: string | null; // ว่าง = วันตามรอบกรีด ยังไม่มีใครจด
  plot_id: string;
  tap_date: string;
  status: TappingStatus;
  product: ProductType | null;
  note: string | null;
  skip_reason?: SkipReason | null;
  acid_done?: boolean | null; // ว่าง = ไม่มีสถานะหยอดกรด (น้ำยางสด หรือยังไม่กรีด)
  shifted?: boolean; // งดแล้วเลื่อนรอบที่เหลือออกไป 1 วัน
  recorded_by?: string | null;
  recorded_at?: string | null;
  plot: { name: string };
  workers?: ({ agreement_id: string } & InPayroll)[]; // คนที่กรีดวันนั้น ไม่มีเลย = เจ้าของกรีดเอง
};

// คนที่ทำงานแปลงเดียวกัน agreement_id ว่าง = เจ้าของสวน
export type PlotPerson = {
  plot_id: string;
  person_id: string;
  full_name: string;
  agreement_id: string | null;
  start_date: string | null;
  end_date: string | null;
};

export type TappingLog = {
  id: number;
  plot_id: string;
  tap_date: string | null; // ว่าง = เรื่องรอบกรีดของทั้งแปลง
  actor_id: string;
  actor_name: string;
  kind: "status" | "acid" | "crew" | "note" | "cycle";
  old_value: string | null;
  new_value: string | null;
  detail: { reason?: SkipReason | null; shifted?: boolean; name?: string; days?: number; tap?: number; rest?: number; start?: string } | null;
  created_at: string;
  plot: { name: string };
};

export type WeighSlip = InPayroll & {
  id: string;
  plot_id: string;
  agreement_id: string | null;
  sold_on: string;
  product: ProductType;
  gross_kg: number;
  tare_kg: number;
  net_kg: number;
  billable_kg: number;
  drc_pct: number | null;
  price_per_kg: number;
  total_amount: number;
  tapper_amount: number;
  owner_amount: number;
  photo_path: string | null;
  note: string | null;
  status: SlipStatus;
  created_by: string;
  plot: { name: string };
  agreement: { status: AgreementStatus; tapper: { full_name: string } } | null;
};

export type FertilizerLog = {
  id: string;
  plot_id: string;
  applied_on: string;
  formula: string;
  amount_kg: number;
  next_due_on: string | null;
  note: string | null;
  created_by: string;
  expense_id: string | null;
  photo_paths?: string[];
  plot: Pick<Plot, "name" | "tree_count">;
  creator: { full_name: string } | null; // คนกรีดมองไม่เห็นชื่อคนกรีดคนอื่น
  expense: { amount: number } | null; // เห็นเฉพาะเจ้าของสวน
};

export type ExpenseCategory = { id: string; name: string; is_active: boolean };

export type Expense = {
  id: string;
  owner_id: string;
  plot_id: string | null;
  category_id: string;
  amount: number;
  spent_on: string;
  note: string | null;
  plot: { name: string } | null;
  category: { name: string };
  fertilizer: unknown; // มีค่า = มาจากบันทึกใส่ปุ๋ย ต้องแก้ที่หน้านั้น
};

// รายรับอื่นนอกจากขายยาง
export type Income = {
  id: string;
  owner_id: string;
  plot_id: string | null;
  source: string;
  amount: number;
  received_on: string;
  note: string | null;
  plot: { name: string } | null;
};

export type Advance = {
  id: string;
  agreement_id: string;
  amount: number;
  paid_on: string;
  note: string | null;
  deductions: { amount: number; payroll: { status: PayrollStatus } | null }[];
  agreement: { tapper: { full_name: string }; plot: { name: string } };
};

export type Payroll = {
  id: string;
  agreement_id: string;
  period_start: string;
  period_end: string;
  share_amount: number;
  days_worked: number;
  daily_amount: number;
  advance_deducted: number;
  net_amount: number;
  status: PayrollStatus;
  paid_on: string | null;
  received_at: string | null;
  photo_paths?: string[]; // สลิปโอนเงิน (ไม่มีช่องนี้เลย = ยังไม่ได้รันไฟล์ SQL 013)
  agreement: Agreement & { tapper: Person }; // มีค่าจ้างแปลว่าตอบรับแล้ว
};

export type MonthRow = { month: number; income: number; wages: number; expense: number; profit: number; kg: number };
export type PlotRow = Omit<MonthRow, "month"> & {
  plot_id: string | null;
  plot_name: string;
  area_rai: number | null;
  kg_per_rai: number | null;
};
