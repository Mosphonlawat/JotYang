import "server-only";
import { today } from "@/lib/format";
import { allRows, PAGE_SIZE, rows } from "@/lib/query";
import type { MonthRow, PlotRow } from "@/types";
import type { Sale, Skip, Spent, Tap } from "./summary";

export const getMonthlyReport = (year: number) => rows<MonthRow[]>((db) => db.rpc("report_monthly", { p_year: year }));

export const getPlotReport = (year: number) => rows<PlotRow[]>((db) => db.rpc("report_plots", { p_year: year }));

// ข้อมูลดิบสำหรับนับวันกรีด รอบขาย และรายจ่ายตามหมวด (คำนวณใน summary.ts)
// วันกรีดกับใบเสร็จดึงย้อนไปถึงปีก่อน เพราะรอบขายแรกของปีอาจเริ่มกรีดตั้งแต่ปลายปีก่อน
export async function getYearActivity(year: number) {
  const exact = { count: "exact" } as const;
  const lastYear = `${year - 1}-01-01`, first = `${year}-01-01`, end = `${year}-12-31`;
  const [days, sales, spent] = await Promise.all([
    // ใช้ * เพราะช่องหยอดกรดและเหตุผลงดเพิ่มมาในไฟล์ SQL 007 ถ้ายังไม่ได้รันหน้านี้ต้องเปิดได้
    allRows<(Tap & Skip) & { status: "done" | "skipped" }>((db, from) => db.from("tapping_days").select("*", exact)
      .in("status", ["done", "skipped"]).gte("tap_date", lastYear).lte("tap_date", end).order("tap_date").order("id").range(from, from + PAGE_SIZE - 1)),
    allRows<Sale>((db, from) => db.from("weigh_slips").select("plot_id, sold_on, product, billable_kg, total_amount, plot:plots(name)", exact)
      .eq("status", "confirmed").gte("sold_on", lastYear).lte("sold_on", end).order("sold_on").order("id").range(from, from + PAGE_SIZE - 1)),
    allRows<Spent>((db, from) => db.from("expenses").select("amount, category:expense_categories(name)", exact)
      .gte("spent_on", first).lte("spent_on", end).order("spent_on").order("id").range(from, from + PAGE_SIZE - 1)),
  ]);
  return { taps: days.filter((d) => d.status === "done"), skips: days.filter((d) => d.status === "skipped" && d.tap_date <= today()), sales, spent };
}
