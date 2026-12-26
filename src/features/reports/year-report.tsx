import { BarList } from "@/components/bar-list";
import { Bars } from "@/components/bars";
import { Curve } from "@/components/curve";
import { Detail, Empty } from "@/components/ui";
import { productLabel } from "@/config/labels";
import { getIncomes } from "@/features/incomes/queries";
import { amount, baht, months, num, shortMonths, today, whole } from "@/lib/format";
import { Panel, Profit } from "./parts";
import { PlotList } from "./plot-list";
import { getMonthlyReport, getPlotReport, getYearActivity } from "./queries";
import { RoundAverages } from "./round-averages";
import { RoundList } from "./round-list";
import { countTapDays, hasMoney, priceByMonth, sumByCategory, toRounds, totals, versus } from "./summary";
import { TapSummary } from "./tap-summary";

export async function YearReport({ year }: { year: number }) {
  const [rows, lastRows, plots, activity, incomes] = await Promise.all([
    getMonthlyReport(year), getMonthlyReport(year - 1), getPlotReport(year), getYearActivity(year), getIncomes(`${year}-01-01`, `${year}-12-31`),
  ]);
  const taps = countTapDays(year, activity.taps), lastTaps = countTapDays(year - 1, activity.taps);
  const active = rows.filter(hasMoney), now = today(), open = now.startsWith(`${year}-`);
  if (!active.length && !taps.total) return <Empty>{open ? "ปีนี้ยังไม่มีข้อมูล" : "ปีนั้นไม่มีข้อมูล"}</Empty>;

  const until = open ? Number(now.slice(5, 7)) : 12; // ปีที่ยังไม่จบ เทียบกับปีก่อนถึงเดือนเดียวกัน
  const total = totals(rows), last = totals(lastRows.slice(0, until)), compare = hasMoney(last);
  const profit = { label: open ? "กำไรปีนี้" : `กำไรปี ${year + 543}`, value: total.profit, note: compare ? versus(total.profit, until < 12 ? "ปีก่อนช่วงเดียวกัน" : "ปีก่อน", last.profit, open) : null };
  const table = [["เงินเข้า", total.income, last.income], ["หัก ค่าจ้าง", -total.wages, -last.wages], ["หัก รายจ่าย", -total.expense, -last.expense], ["กำไร", total.profit, last.profit]] as const;
  const prices = priceByMonth(year, activity.sales), rounds = toRounds(year, activity.taps, activity.sales), categories = sumByCategory(activity.spent);
  const other = incomes.reduce((t, i) => t + Number(i.amount), 0);
  const best = active.reduce((b, r) => (Number(r.profit) > Number(b.profit) ? r : b), active[0]);
  const priceCurve = (p: (typeof prices)[number]) => (
    <>
      <Curve points={p.prices.map((v, i) => ({ label: shortMonths[i], value: v, text: v === null ? "" : num(v, "บาท") }))} mark={p.best} title={`ราคา${productLabel[p.product]}เฉลี่ยต่อกิโล`} />
      {p.prices.filter(Boolean).length === 1 && <p className="mt-2 text-sm text-muted">มีราคาเดือนเดียว{open && until < 12 && " เดือนหน้าขายอีกจะมีเส้นให้เทียบ"}</p>}
    </>
  );
  const tapMonths = taps.byMonth.map((n, i) => ({ label: shortMonths[i], value: n, text: n ? `${n} วัน` : "-" })).slice(Math.max(taps.byMonth.findIndex((n) => n > 0), 0), until);

  return (
    <>
      <div className="grid items-start gap-x-9 gap-y-6 lg:grid-cols-2">
        <Profit {...profit} className="lg:hidden" />
        {prices[0] && (
          <section className="lg:order-2">
            <h2 className="text-lg font-semibold">{prices[0].prices.filter(Boolean).length > 1 ? `ขายได้ราคาดีสุดเดือน${months[prices[0].best]}` : `ขายได้กิโลละ ${num(prices[0].average, "บาท")}`}</h2>
            <p className="text-sm text-muted">{productLabel[prices[0].product]} ราคาเฉลี่ยต่อกิโล{prices[0].product === "latex" && "เนื้อยางแห้ง"}</p>
            {priceCurve(prices[0])}
          </section>
        )}
        <Panel href={`?year=${year - 1}`} label="ดูรายงานปีก่อน">
          <Profit {...profit} dark className="mb-5 max-lg:hidden" />
          <h2 className="mb-4 pr-14 text-lg font-semibold lg:sr-only">{compare ? "เทียบกับปีก่อน" : "กำไรมาจากไหน"}</h2>
          <table className="w-full text-right tabular-nums">
            <thead className="text-sm text-mist"><tr><th scope="col" className="pb-1 text-left font-normal">บาท</th><th scope="col" className="font-normal">{open ? "ปีนี้" : year + 543}</th>{compare && <th scope="col" className="font-normal">{open ? "ปีก่อน" : year + 542}</th>}</tr></thead>
            <tbody>
              {table.map(([label, value, before]) => (
                <tr key={label}><th scope="row" className="py-2 text-left font-normal">{label}</th><td className="font-semibold">{whole(value)}</td>{compare && <td className="text-mist">{whole(before)}</td>}</tr>
              ))}
            </tbody>
          </table>
          {compare && until < 12 && <p className="pt-1 pb-2 text-sm text-mist">ปีก่อนนับถึงเดือน{months[until - 1]}เหมือนกัน</p>}
        </Panel>
      </div>

      <div>
        {prices.slice(1).map((p) => <Detail key={p.product} title={`ราคา${productLabel[p.product]}`} side={`เฉลี่ย ${num(p.average, "บาท")}`}>{priceCurve(p)}</Detail>)}
        {best && (
          <Detail title="กำไรแต่ละเดือน" side={`${active.length} เดือน`}>
            <Bars title="กำไรแต่ละเดือน" bars={rows.map((r) => ({ label: shortMonths[r.month - 1], value: hasMoney(r) ? Number(r.profit) : null }))} mark={best.month - 1} />
            <table className="mt-4 w-full max-w-2xl text-right text-sm tabular-nums">
              <thead className="text-muted"><tr className="border-b border-line"><th scope="col" className="py-2 text-left font-normal">เดือน</th><th scope="col" className="font-normal">เงินเข้า</th><th scope="col" className="font-normal">เงินออก</th><th scope="col" className="font-normal">กำไร</th></tr></thead>
              <tbody className="divide-y divide-line">
                {active.map((r) => <tr key={r.month}><th scope="row" className="py-2 text-left font-normal">{shortMonths[r.month - 1]}</th><td>{amount(r.income)}</td><td>{amount(Number(r.wages) + Number(r.expense))}</td><td>{amount(r.profit)}</td></tr>)}
              </tbody>
            </table>
            {other > 0 && <p className="mt-3 text-sm text-muted">เงินเข้ารวมรายรับอื่นนอกจากขายยาง {baht(other)}</p>}
          </Detail>
        )}
        {categories.length > 0 && (
          <Detail title="รายจ่ายตามหมวด" side={baht(total.expense)}>
            <BarList stacked items={categories.map((c) => ({ label: c.name, value: c.amount, text: baht(c.amount) }))} />
            {total.wages > 0 && <p className="mt-4 text-sm text-muted">ไม่รวมค่าจ้างคนกรีด {baht(total.wages)}</p>}
          </Detail>
        )}
        <Detail title="ผลผลิตและวันกรีด" side={`${taps.total} วัน`}>
          <div className="space-y-6">
            {taps.total > 0 && <div><p className="mb-3">กรีดทั้งปี {taps.total} วัน{lastTaps.total > 0 && <span className="text-muted"> ปีก่อน {lastTaps.total} วัน</span>}</p><BarList items={tapMonths} /></div>}
            <TapSummary period={String(year)} taps={activity.taps} skips={activity.skips} />
            <RoundAverages rounds={rounds} />
            {rounds.length > 0 && <div className="border-t border-line"><Detail title="ดูทีละรอบขาย" side={`${rounds.length} รอบ`}><RoundList rounds={rounds} /></Detail></div>}
          </div>
        </Detail>
        {plots.length > 0 && <Detail title="แยกตามแปลง" side={`${plots.filter((p) => p.plot_id).length} แปลง`}><PlotList plots={plots} tapDays={taps.ofPlot} /></Detail>}
      </div>
      <p className="text-sm text-muted">
        กรีดหลายแปลงหรือหลายคนในวันเดียวกันนับเป็น 1 วัน นับเฉพาะใบเสร็จที่ยืนยันแล้ว ค่าจ้างนับตามวันที่เกิดงาน น้ำยางสดนับเป็นเนื้อยางแห้ง ส่วนยางก้อนถ้วยนับน้ำหนักตามใบเสร็จ
      </p>
    </>
  );
}
