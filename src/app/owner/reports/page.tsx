import type { Metadata } from "next";
import { BarList } from "@/components/bar-list";
import { Card, Empty, Figures, Fold, PageHeader, YearPicker } from "@/components/ui";
import { skipReasonLabel } from "@/config/labels";
import { getIncomes } from "@/features/incomes/queries";
import { MonthChart } from "@/features/reports/month-chart";
import { PlotList } from "@/features/reports/plot-list";
import { getMonthlyReport, getPlotReport, getYearActivity } from "@/features/reports/queries";
import { RoundAverages } from "@/features/reports/round-averages";
import { RoundList } from "@/features/reports/round-list";
import { countAcid, countSkips, countTapDays, sumByCategory, toRounds } from "@/features/reports/summary";
import { baht, readYear, shortMonths, today } from "@/lib/format";
import type { Search } from "@/lib/query";

export const metadata: Metadata = { title: "รายงาน" };

export default async function ReportsPage({ searchParams }: Search) {
  const year = readYear((await searchParams).year);
  const [months, plots, activity, incomes] = await Promise.all([
    getMonthlyReport(year), getPlotReport(year), getYearActivity(year), getIncomes(`${year}-01-01`, `${year}-12-31`),
  ]);
  const otherIncome = incomes.reduce((t, i) => t + Number(i.amount), 0);
  const sum = (key: "income" | "wages" | "expense" | "profit") => months.reduce((t, m) => t + Number(m[key]), 0);

  const tapDays = countTapDays(year, activity.taps);
  const skips = countSkips(year, activity.skips);
  const acid = countAcid(year, activity.taps);
  const rounds = toRounds(year, activity.taps, activity.sales);
  const categories = sumByCategory(activity.spent);
  // แสดงตั้งแต่เดือนแรกที่กรีด ถ้าเป็นปีนี้ก็ถึงแค่เดือนปัจจุบัน จะได้ไม่มีแถวว่างยาว
  const firstMonth = tapDays.byMonth.findIndex((n) => n > 0);
  const lastMonth = today().startsWith(`${year}-`) ? Number(today().slice(5, 7)) : 12;
  const tapMonths = tapDays.byMonth.map((n, i) => ({ label: shortMonths[i], value: n, text: n ? `${n} วัน` : "-" })).slice(Math.max(firstMonth, 0), lastMonth);

  return (
    <div className="space-y-4">
      <PageHeader title="รายงาน"><YearPicker year={year} /></PageHeader>
      <Card>
        <Figures items={[
          { label: "รายรับ", value: baht(sum("income")) },
          { label: "ค่าจ้างคนกรีด", value: baht(sum("wages")) },
          { label: "รายจ่าย", value: baht(sum("expense")) },
          { label: "กำไร", value: baht(sum("profit")) },
        ]} />
      </Card>
      {!plots.length && !tapDays.total && !skips.total ? <Empty>ปีนี้ยังไม่มีข้อมูล</Empty> : (
        <>
          {/* จอคอม: ซ้ายเรื่องเงิน ขวาเรื่องกรีด */}
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <div className="space-y-4">
              {plots.length > 0 && (
                <Card title="รายรับรายจ่ายรายเดือน">
                  <MonthChart data={months} />
                  {otherIncome > 0 && <p className="mt-3 text-sm text-muted">รายรับรวมเงินอื่นนอกจากขายยาง {baht(otherIncome)}</p>}
                </Card>
              )}
              <Card title="รายจ่ายทั้งปีแยกตามหมวด">
                {categories.length ? <BarList stacked items={categories.map((c) => ({ label: c.name, value: c.amount, text: baht(c.amount) }))} /> : <Empty>ปีนี้ยังไม่มีรายจ่าย</Empty>}
                {sum("wages") > 0 && <p className="mt-4 text-sm text-muted">ไม่รวมค่าจ้างคนกรีด {baht(sum("wages"))}</p>}
              </Card>
            </div>
            <div className="space-y-4">
              <Card title={`กรีดทั้งปี ${tapDays.total} วัน`}>
                {tapDays.total ? <BarList items={tapMonths} /> : <Empty>ปีนี้ยังไม่ได้จดวันกรีด</Empty>}
                {(skips.total > 0 || acid.total > 0) && (
                  <dl className="mt-4 space-y-2 border-t border-line pt-3">
                    {skips.total > 0 && (
                      <div className="flex justify-between gap-3">
                        <dt>งดกรีด <span className="block text-sm text-muted">{skips.reasons.map((r) => `${r.reason === "none" ? "ไม่ระบุ" : skipReasonLabel[r.reason]} ${r.days}`).join(", ")}</span></dt>
                        <dd className="font-semibold whitespace-nowrap">{skips.total} วัน</dd>
                      </div>
                    )}
                    {acid.total > 0 && (
                      <div className="flex justify-between gap-3">
                        <dt>หยอดกรดแล้ว <span className="block text-sm text-muted">ไม่นับน้ำยางสด</span></dt>
                        <dd className="font-semibold whitespace-nowrap">{acid.done} จาก {acid.total} วัน</dd>
                      </div>
                    )}
                  </dl>
                )}
              </Card>
              <Card title="ผลผลิตต่อรอบขาย"><RoundAverages rounds={rounds} /></Card>
            </div>
          </div>

          {rounds.length > 0 && <Fold title={`ดูทีละรอบขาย (${rounds.length} รอบ)`}><RoundList rounds={rounds} /></Fold>}
          {plots.length > 0 && <Card title="รายแปลง"><PlotList plots={plots} tapDays={tapDays.ofPlot} /></Card>}

          <p className="text-sm text-muted">
            กรีดหลายแปลงหรือหลายคนในวันเดียวกันนับเป็น 1 วัน นับเฉพาะใบเสร็จที่ยืนยันแล้ว ค่าจ้างนับตามวันที่เกิดงาน น้ำยางสดนับเป็นเนื้อยางแห้ง ส่วนยางก้อนถ้วยนับน้ำหนักตามใบเสร็จ
          </p>
        </>
      )}
    </div>
  );
}
