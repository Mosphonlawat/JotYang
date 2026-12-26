import { CalendarDays, ChevronRight, Droplet, QrCode, ReceiptText, ShoppingBag, Wallet } from "lucide-react";
import Link from "@/components/link";
import { NoticeRow } from "@/components/notice-row";
import { Tile } from "@/components/tile";
import { Card, Greeting } from "@/components/ui";
import { getExpenses } from "@/features/expenses/queries";
import { DueList } from "@/features/fertilizer/due-list";
import { getDueFertilizer } from "@/features/fertilizer/queries";
import { getOwed } from "@/features/payroll/queries";
import { getPlots } from "@/features/plots/queries";
import { publicKey } from "@/features/push/crypto";
import { PushInvite } from "@/features/push/push-card";
import { Versus } from "@/features/reports/parts";
import { getMonthlyReport } from "@/features/reports/queries";
import { countDates, monthVersus } from "@/features/reports/summary";
import { getPendingSlips, getSales } from "@/features/slips/queries";
import { Sales } from "@/features/slips/sales";
import { AcidReminder, REMIND_DAYS } from "@/features/tapping/acid-reminder";
import { LiveUpdates } from "@/features/tapping/live-updates";
import { getCalendarVersion, getTappingDays, getTappingLog } from "@/features/tapping/queries";
import { RecentActivity } from "@/features/tapping/recent-activity";
import { TapToday } from "@/features/tapping/tap-today";
import { getForecasts } from "@/features/weather/forecast";
import { RainStrip } from "@/features/weather/rain-strip";
import { requireRole } from "@/lib/auth";
import { addDays, baht, monthInfo, months, today, whole } from "@/lib/format";

export default async function OwnerHome() {
  const now = today(), m = monthInfo(), year = Number(now.slice(0, 4)), month = Number(now.slice(5, 7));
  const from = [m.first, addDays(now, -REMIND_DAYS)].sort()[0]; // ทั้งเดือนนี้ และย้อนพอสำหรับเตือนหยอดกรด
  const plotList = getPlots(), version = getCalendarVersion();
  const [profile, stamp, plots, report, lastYear, pending, sales, expenses, owed, due, days, log] = await Promise.all([
    requireRole("owner"), version, plotList, getMonthlyReport(year), getMonthlyReport(year - 1), getPendingSlips(), getSales(m.first, m.last), getExpenses(m.first, m.last), getOwed(), getDueFertilizer(plotList),
    // อ่านหลังได้เลขเวอร์ชัน ถ้าอีกฝ่ายจดระหว่างนั้น รอบถัดไปจะรู้ว่าต้องโหลดใหม่
    version.then(() => getTappingDays(plotList, from, addDays(now, 9))), version.then(() => getTappingLog(4)),
  ]);
  if (!plots.length) {
    return (
      <>
        <Greeting name={profile.full_name} />
        <Card title="เริ่มใช้งาน">
          <p className="mb-4">เพิ่มแปลงยางก่อน แล้วจึงจดวันกรีด ใบเสร็จการขาย และรายจ่ายได้</p>
          <Link className="btn btn-primary" href="/owner/plots">เพิ่มแปลงยาง</Link>
        </Card>
      </>
    );
  }

  const forecasts = getForecasts(plots), pushKey = publicKey(); // ไม่ await พยากรณ์ขึ้นตามมาทีหลัง
  const money = report[month - 1], note = monthVersus(month, report, lastYear, true);
  const thisMonth = days.filter((d) => d.tap_date >= m.first && d.tap_date <= now);
  const senders = [...new Set(pending.flatMap((s) => s.agreement?.tapper.full_name ?? []))];
  const count = (status: "done" | "skipped") => countDates(thisMonth.filter((d) => d.status === status));

  return (
    <>
      <LiveUpdates version={stamp} />
      <Greeting name={profile.full_name} />
      <div className="grid items-start gap-x-8 gap-y-5 lg:grid-cols-2">
        <div className="space-y-5">
          <TapToday role="owner" plots={plots} days={days} forecasts={forecasts} />
          {pending.length > 0 && (
            <NoticeRow href={`/owner/slips?month=${pending[0].sold_on.slice(0, 7)}`} icon={ReceiptText} title={`ใบเสร็จรอยืนยัน ${pending.length} ใบ`} text={`${senders.join(", ")} ${pending.length > 1 ? "รวม " : ""}${baht(pending.reduce((t, s) => t + Number(s.total_amount), 0))}`} />
          )}
          <AcidReminder days={days} />
          <DueList role="owner" due={due} />
          <RainStrip role="owner" plots={plots} forecasts={forecasts} />
        </div>
        <div className="space-y-3.5">
          <Link href="/owner/reports" className="block rounded-3xl px-5 py-4.5 leading-snug inset-ring-[1.5px] inset-ring-line hover:bg-tile">
            <span className="flex items-center justify-between gap-3">กำไรเดือน{months[month - 1]}<span className="flex shrink-0 items-center font-semibold text-brand">ดูรายงาน<ChevronRight size={18} aria-hidden /></span></span>
            <span className="mt-1 flex flex-wrap items-baseline gap-x-2"><strong className={`text-[2.5rem] leading-tight font-bold tabular-nums ${money.profit < 0 ? "text-bad" : ""}`}>{whole(money.profit)}</strong><span className="text-muted">บาท</span></span>
            {note && <Versus note={note} className={note.up === false ? "text-out" : "text-brand"} />}
          </Link>
          <div className="grid grid-cols-2 gap-3.5">
            <Tile href="/owner/slips" icon={Droplet} label="ขายยาง" value={whole(money.kg)} unit="กก." sub={`ขาย ${sales.length} ครั้ง`} />
            <Tile href="/owner/tapping" icon={CalendarDays} tone="slate" label="กรีดแล้ว" value={String(count("done"))} unit="วัน" sub={`งดกรีด ${count("skipped")} วัน`} />
            <Tile href="/owner/payroll" icon={Wallet} tone="amber" due={owed > 0} label="ค่าจ้าง" value={whole(owed)} unit="บาท" sub={owed > 0 ? "รอจ่าย" : "ไม่มีค้างจ่าย"} />
            <Tile href="/owner/expenses?tab=out" icon={ShoppingBag} tone="out" label="รายจ่าย" value={whole(money.expense)} unit="บาท" sub={expenses.length ? `${expenses.length} รายการ` : "ยังไม่มีรายการ"} />
          </div>
          {pushKey && <PushInvite publicKey={pushKey} />}
          <RecentActivity role="owner" me={profile.id} log={log} />
          <NoticeRow href="/owner/invite" icon={QrCode} title="เชิญคนกรีดเข้าดูแลสวน" text="ส่งลิงก์ หรือให้สแกน QR" quiet />
        </div>
      </div>
      {sales.length > 0 && <section className="mt-8 max-lg:hidden"><h2 className="text-lg font-semibold">ขายยางเดือนนี้</h2><Sales sales={sales} /></section>}
    </>
  );
}
