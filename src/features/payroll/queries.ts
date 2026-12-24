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

export const advanceDue = (a: Advance) => Number(a.amount) - a.deductions.reduce((t, d) => t + Number(d.amount), 0);
