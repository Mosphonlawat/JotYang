import "server-only";
import { cache } from "react";
import { rows } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import type { Plot, PlotPerson, TappingDay, TappingLog } from "@/types";
import { withCycle, type Shift } from "./cycle";

// ฐานข้อมูลมีปฏิทินร่วมแล้วหรือยัง (ไฟล์ SQL 008) ถ้ายังไม่ได้รัน ทุกหน้าต้องเปิดดูได้
export const hasSharedCalendar = (plots: Plot[]) => plots.some((p) => "cycle_tap" in p);

// วันที่งดแล้วเลื่อนรอบ ต้องใช้ทั้งหมดตั้งแต่เริ่มรอบจึงจะนับวันถัดไปถูก
export const getShifts = cache(() =>
  rows<Shift[]>((db) => db.from("tapping_days").select("plot_id, tap_date").eq("shifted", true).order("tap_date", { ascending: false })));

export async function getTappingDays(plots: Plot[], from: string, to: string) {
  if (!plots.length) return [];
  const shared = hasSharedCalendar(plots);
  const [records, shifts] = await Promise.all([
    rows<TappingDay[]>((db) =>
      db.from("tapping_days").select(`*, plot:plots(name)${shared ? ", workers:tapping_workers(agreement_id, payroll_id, payroll:payrolls(status))" : ""}`)
        .in("plot_id", plots.map((p) => p.id)).gte("tap_date", from).lte("tap_date", to).order("tap_date")),
    shared ? getShifts() : [],
  ]);
  return withCycle(plots, records, shifts, from, to);
}

export const getPlotPeople = () => rows<PlotPerson[]>((db) => db.rpc("plot_people"));

export const getTappingLog = (limit: number) => rows<TappingLog[]>((db) =>
  db.from("tapping_log").select("*, plot:plots(name)").order("id", { ascending: false }).limit(limit));

// เปลี่ยนทุกครั้งที่มีใครจดหรือแก้ในแปลงที่มองเห็น ว่าง = ยังไม่ได้รันไฟล์ 008
export async function getCalendarVersion() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("calendar_version");
  return (data as string | null) ?? "";
}
