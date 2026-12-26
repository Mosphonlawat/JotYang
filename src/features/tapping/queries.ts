import "server-only";
import { cache } from "react";
import { allRows, PAGE_SIZE, rows } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import type { Agreement, InPayroll, Plot, PlotPerson, TappingDay, TappingLog } from "@/types";
import { withCycle, type Shift } from "./cycle";

// วันที่งดแล้วเลื่อนรอบ ต้องใช้ทั้งหมดตั้งแต่เริ่มรอบจึงจะนับวันถัดไปถูก
export const getShifts = cache(() =>
  rows<Shift[]>((db) => db.from("tapping_days").select("plot_id, tap_date").eq("shifted", true).order("tap_date", { ascending: false })));

// ส่ง plots มาตั้งแต่ยังโหลดไม่เสร็จ (Promise) ได้ จะได้ดึงไปพร้อมกัน แล้วค่อยคัดเฉพาะแปลงที่ส่งมา
export async function getTappingDays(plots: Plot[] | Promise<Plot[]>, from: string, to: string) {
  const [mine, records, shifts] = await Promise.all([
    plots,
    rows<TappingDay[]>((db) => {
      const query = db.from("tapping_days").select("*, plot:plots(name), workers:tapping_workers(agreement_id, payroll_id, payroll:payrolls(status))")
        .gte("tap_date", from).lte("tap_date", to).order("tap_date");
      return Array.isArray(plots) ? query.in("plot_id", plots.map((p) => p.id)) : query;
    }),
    getShifts(),
  ]);
  return withCycle(mine, records.filter((r) => mine.some((p) => p.id === r.plot_id)), shifts, from, to);
}

// วันที่จดไว้จริง พร้อมค่าแรงรายวันของแต่ละคน สำหรับรวมยอด (คนกรีดเห็นข้อตกลงเฉพาะของตัวเอง คนอื่น agreement จะว่าง)
export type WorkDay = Pick<TappingDay, "plot_id" | "tap_date" | "status" | "product" | "skip_reason" | "acid_done" | "plot"> & {
  workers: (InPayroll & { agreement: Pick<Agreement, "kind" | "daily_wage"> | null })[];
};
export const getWorkDays = (from: string, to: string) => allRows<WorkDay>((db, at) =>
  db.from("tapping_days").select("*, plot:plots(name), workers:tapping_workers(payroll_id, payroll:payrolls(status), agreement:agreements(kind, daily_wage))", { count: "exact" })
    .in("status", ["done", "skipped"]).gte("tap_date", from).lte("tap_date", to).order("tap_date").order("id").range(at, at + PAGE_SIZE - 1));

export const getPlotPeople = () => rows<PlotPerson[]>((db) => db.rpc("plot_people"));

export const getTappingLog = (limit: number) => rows<TappingLog[]>((db) =>
  db.from("tapping_log").select("*, plot:plots(name)").order("id", { ascending: false }).limit(limit));

// เปลี่ยนทุกครั้งที่มีใครจดหรือแก้ในแปลงที่มองเห็น ว่าง = ถามไม่สำเร็จ
export async function getCalendarVersion() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("calendar_version");
  return (data as string | null) ?? "";
}
