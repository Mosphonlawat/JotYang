import "server-only";
import { agreementColumns } from "@/features/agreements/queries";
import { rows } from "@/lib/query";
import type { Advance, Payroll } from "@/types";

export const getPayrolls = () => rows<Payroll[]>((db) =>
  db.from("payrolls").select(`*, agreement:agreements(${agreementColumns})`).order("created_at", { ascending: false }).limit(100));

// คนกรีดใช้ * เพราะเบอร์พร้อมเพย์เพิ่มมาในไฟล์ SQL 009 ถ้ายังไม่ได้รันหน้านี้ต้องเปิดได้
export const getPayroll = (id: string) => rows<Payroll | null>((db) =>
  db.from("payrolls").select("*, agreement:agreements(*, plot:plots(name, area_rai), tapper:profiles!agreements_tapper_id_fkey(*))").eq("id", id).maybeSingle());

export const getAdvances = () => rows<Advance[]>((db) =>
  db.from("advances")
    .select("*, deductions:payroll_advances(amount, payroll:payrolls(status)), agreement:agreements(plot:plots(name), tapper:profiles!agreements_tapper_id_fkey(full_name))")
    .order("paid_on", { ascending: false }));

// ค่าจ้างที่ยังค้างจ่ายทั้งหมด หักเงินเบิกแล้ว: ใบค่าจ้างที่ยังไม่จ่าย รวมกับใบเสร็จและวันทำงานที่ยังไม่ได้ทำใบ
type Owed = { daily_wage: number | null; slips: { tapper_amount: number }[]; work: unknown[]; payrolls: { net_amount: number }[]; advances: Advance[] };
export async function getOwed() {
  const list = await rows<Owed[]>((db) =>
    db.from("agreements").select("daily_wage, slips:weigh_slips(tapper_amount), work:tapping_workers(day:tapping_days!inner(status)), payrolls(net_amount), advances(amount, deductions:payroll_advances(amount))")
      .eq("slips.status", "confirmed").is("slips.payroll_id", null)
      .eq("work.day.status", "done").is("work.payroll_id", null)
      .eq("payrolls.status", "unpaid"));
  const sum = (values: number[]) => values.reduce((t, v) => t + Number(v), 0);
  return sum(list.map((a) => Math.max(0,
    sum(a.slips.map((s) => s.tapper_amount)) + Number(a.daily_wage) * a.work.length + sum(a.payrolls.map((p) => p.net_amount)) - sum(a.advances.map(advanceDue)))));
}

export const advanceDue = (a: Pick<Advance, "amount" | "deductions">) => Number(a.amount) - a.deductions.reduce((t, d) => t + Number(d.amount), 0);
