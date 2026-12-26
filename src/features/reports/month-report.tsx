import { ArrowDownLeft, CalendarDays, ShoppingBag, Wallet, type LucideIcon } from "lucide-react";
import { BarList } from "@/components/bar-list";
import { Bars } from "@/components/bars";
import { Tile } from "@/components/tile";
import { Detail, Empty } from "@/components/ui";
import { getExpenses } from "@/features/expenses/queries";
import { getIncomes } from "@/features/incomes/queries";
import { sumWages, toWages } from "@/features/payroll/wages";
import { getSales } from "@/features/slips/queries";
import { Sales } from "@/features/slips/sales";
import { getWorkDays } from "@/features/tapping/queries";
import { amount, baht, monthInfo, months, num, shortMonths, today, whole } from "@/lib/format";
import { Panel, Profit } from "./parts";
import { PlotList } from "./plot-list";
import { getMonthlyReport } from "./queries";
import { countDates, hasMoney, isFirstMonth, monthVersus, plotRows, sumByCategory } from "./summary";
import { TapSummary } from "./tap-summary";

export async function MonthReport({ month }: { month: string }) {
  const m = monthInfo(month), year = Number(month.slice(0, 4)), at = Number(month.slice(5)), now = today();
  const [thisYear, lastYear, sales, days, expenses, incomes] = await Promise.all([
    getMonthlyReport(year), getMonthlyReport(year - 1), getSales(m.first, m.last), getWorkDays(m.first, m.last), getExpenses(m.first, m.last), getIncomes(m.first, m.last),
  ]);
  const row = thisYear[at - 1];
  if (!hasMoney(row) && !days.length) return <Empty>{month === now.slice(0, 7) ? "เดือนนี้ยังไม่มีข้อมูล" : "เดือนนั้นไม่มีข้อมูล"}</Empty>;

  const wages = toWages(sales, days), waiting = sumWages(wages.filter((w) => !w.paid));
  const kg = sales.reduce((t, s) => t + Number(s.billable_kg), 0), other = incomes.reduce((t, i) => t + Number(i.amount), 0);
  const categories = sumByCategory(expenses);
  const plots = plotRows(sales, wages, expenses, incomes);
  const taps = days.filter((d) => d.status === "done"), skips = days.filter((d) => d.status === "skipped" && d.tap_date <= now);
  const current = month === now.slice(0, 7);
  // หกเดือนล่าสุด นับถอยหลังจากเดือนที่ดูอยู่
  const recent = [...lastYear, ...thisYear].slice(at + 6, at + 12).map((r) => ({ label: shortMonths[r.month - 1], value: hasMoney(r) ? Number(r.profit) : null }));
  const hint: [string, string] = current ? ["เริ่มจดเดือนนี้เดือนแรก", "เดือนหน้าจะมีแท่งให้เทียบ"] : ["เดือนแรกที่จด", "เดือนถัดไปมีแท่งให้เทียบ"];
  const profit = { label: current ? "กำไรเดือนนี้" : `กำไรเดือน${months[at - 1]}`, value: Number(row.profit), note: monthVersus(at, thisYear, lastYear, m.last >= now) };

  return (
    <>
      <div className="grid items-start gap-x-9 gap-y-5 lg:grid-cols-2">
        <Profit {...profit} className="lg:hidden" />
        {recent.some((r) => r.value !== null) && (
          <section className="lg:order-2">
            <h2 className="text-lg font-semibold">กำไร 6 เดือนล่าสุด</h2>
            <Bars title="กำไรหกเดือนล่าสุด" bars={recent} mark={5} hint={isFirstMonth(at, thisYear, lastYear) ? hint : undefined} />
          </section>
        )}
        <Panel href={`/owner/expenses?month=${month}`} label="ดูรายรับรายจ่ายทุกรายการ">
          <Profit {...profit} dark className="mb-3 max-lg:hidden" />
          <h2 className="mb-1 pr-14 text-lg font-semibold lg:sr-only">กำไรมาจากไหน</h2>
          <Line icon={ArrowDownLeft} label="เงินเข้า" note={other ? `ขายยาง ${num(kg, "กก.")} และรายรับอื่น ${whole(other)}` : `ขายยาง ${num(kg, "กก.")}`} value={amount(row.income)} />
          <Line icon={Wallet} label="หัก ค่าจ้าง" note={waiting > 0 ? `รอจ่าย ${whole(waiting)}` : wages.some((w) => w.amount) ? "จ่ายครบแล้ว" : "ไม่มี"} value={amount(-row.wages)} />
          <Line icon={ShoppingBag} label="หัก รายจ่าย" note={expenses.length ? `${expenses.length} รายการ` : "ไม่มี"} value={amount(-row.expense)} />
        </Panel>
      </div>

      <div className="grid items-start gap-x-9 gap-y-4 xl:grid-cols-[1.6fr_1fr]">
        {sales.length > 0 && <section className="max-lg:hidden"><h2 className="text-lg font-semibold">ขายยาง {sales.length} ครั้ง</h2><Sales sales={sales} /></section>}
        <div>
          <div className="mb-3 hidden grid-cols-2 gap-3.5 lg:grid">
            <Tile href={`/owner/tapping?month=${month}`} icon={CalendarDays} tone="slate" label="กรีดแล้ว" value={String(countDates(taps))} unit="วัน" sub={`งดกรีด ${countDates(skips)} วัน`} />
            {categories[0] && <Tile href={`/owner/expenses?month=${month}&tab=out`} icon={ShoppingBag} tone="out" label={categories[0].name} value={whole(categories[0].amount)} unit="บาท" sub="จ่ายมากสุด" />}
          </div>
          {sales.length > 0 && <Detail title="การขายแต่ละครั้ง" side={`${sales.length} ครั้ง`} className="lg:hidden"><Sales sales={sales} /></Detail>}
          <Detail title="วันกรีด" side={`${countDates(taps)} วัน`}><TapSummary period={month} taps={taps} skips={skips} /></Detail>
          {categories.length > 0 && <Detail title="รายจ่ายตามหมวด" side={baht(row.expense)}><BarList stacked items={categories.map((c) => ({ label: c.name, value: c.amount, text: baht(c.amount) }))} /></Detail>}
          {plots.length > 0 && <Detail title="แยกตามแปลง" side={`${plots.filter((p) => p.plot_id).length} แปลง`}><PlotList plots={plots} tapDays={(id) => countDates(taps.filter((t) => t.plot_id === id))} /></Detail>}
        </div>
      </div>
    </>
  );
}

function Line({ icon: Icon, label, note, value }: { icon: LucideIcon; label: string; note: string; value: string }) {
  return (
    <div className="flex min-h-18 items-center gap-4 py-2 leading-snug">
      <Icon size={26} className="shrink-0 text-accent" aria-hidden />
      <span className="min-w-0 flex-1">{label}<span className="block text-sm text-mist">{note}</span></span>
      <span className="text-xl font-bold tabular-nums">{value}</span>
    </div>
  );
}
