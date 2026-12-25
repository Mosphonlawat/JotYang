import type { Metadata } from "next";
import Link from "@/components/link";
import { Card, Empty, MonthPicker, PageHeader } from "@/components/ui";
import { HistoryList } from "@/features/admin/history-list";
import { getHistory, HISTORY_LIMIT } from "@/features/admin/queries";
import { requireRole } from "@/lib/auth";
import { monthInfo } from "@/lib/format";
import type { Search } from "@/lib/query";

export const metadata: Metadata = { title: "ประวัติแก้ไข" };

const filters = [["", "ทั้งหมด"], ["update", "แก้ไข"], ["delete", "ลบ"]];

export default async function HistoryPage({ searchParams }: Search) {
  const [profile, search] = await Promise.all([requireRole("admin"), searchParams]);
  const { month } = monthInfo(search.month);
  const action = filters.find(([key]) => key === search.show)?.[0] ?? "";
  const entries = "deleted_at" in profile ? await getHistory(month, action) : [];
  const show = action && `&show=${action}`;

  return (
    <div className="space-y-4">
      <PageHeader title="ประวัติแก้ไข"><MonthPicker path="/admin/history" month={month} query={show} /></PageHeader>
      <nav aria-label="เลือกประเภท" className="flex gap-2">
        {filters.map(([key, label]) => (
          <Link key={key} href={`/admin/history?month=${month}${key && `&show=${key}`}`} aria-current={key === action ? "page" : undefined}
            className={`flex min-h-11 items-center rounded-full px-5 font-semibold ${key === action ? "bg-brand text-white" : "bg-white text-muted shadow-soft"}`}>{label}</Link>
        ))}
      </nav>
      {!entries.length ? <Empty>เดือนนี้ยังไม่มีการแก้ไขหรือลบ</Empty> : <Card><HistoryList entries={entries} /></Card>}
      {entries.length === HISTORY_LIMIT && <p className="text-sm text-muted">แสดง {HISTORY_LIMIT} รายการล่าสุดของเดือน ที่เก่ากว่านี้อยู่ในไฟล์สำรอง</p>}
      <p className="text-sm text-muted">เริ่มเก็บตั้งแต่วันที่รันไฟล์ 011 การจดครั้งแรกไม่ขึ้นที่นี่ ขึ้นเฉพาะตอนแก้หรือลบ</p>
    </div>
  );
}
