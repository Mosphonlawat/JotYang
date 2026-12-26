import type { Metadata } from "next";
import { MonthReport } from "@/features/reports/month-report";
import { ReportHeader } from "@/features/reports/parts";
import { YearReport } from "@/features/reports/year-report";
import { monthInfo, readYear, today } from "@/lib/format";
import type { Search } from "@/lib/query";

export const metadata: Metadata = { title: "รายงาน" };

// ?month=2026-12 = รายเดือน, ?year=2026 = รายปี ไม่ระบุ = เดือนนี้ และไม่ดูล่วงหน้าเกินวันนี้
export default async function ReportsPage({ searchParams }: Search) {
  const query = await searchParams, now = today().slice(0, 7);
  const year = Math.min(readYear(query.year), Number(now.slice(0, 4)));
  const month = [monthInfo(query.month).month, now].sort()[0];
  return (
    <div className="space-y-6">
      {query.year ? <><ReportHeader year={year} /><YearReport year={year} /></> : <><ReportHeader year={Number(month.slice(0, 4))} month={month} /><MonthReport month={month} /></>}
    </div>
  );
}
