import { Droplet, HandCoins, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { Empty, Fold, MonthPicker, PageHeader } from "@/components/ui";
import { productLabel } from "@/config/labels";
import { deleteExpense } from "@/features/expenses/actions";
import { Entries, expenseIcon, type Entry } from "@/features/expenses/entries";
import { ExpenseForm } from "@/features/expenses/expense-form";
import { MoneyTabs, type Side } from "@/features/expenses/money-tabs";
import { getCategories, getExpenses } from "@/features/expenses/queries";
import { deleteIncome } from "@/features/incomes/actions";
import { IncomeForm } from "@/features/incomes/income-form";
import { getIncomes } from "@/features/incomes/queries";
import { sumWages, toWages } from "@/features/payroll/wages";
import { getPlots } from "@/features/plots/queries";
import { Profit } from "@/features/reports/parts";
import { getMonthlyReport } from "@/features/reports/queries";
import { getSales } from "@/features/slips/queries";
import { getWorkDays } from "@/features/tapping/queries";
import { amount, baht, dayMonth, monthInfo, months, num, today, whole } from "@/lib/format";
import type { Search } from "@/lib/query";

export const metadata: Metadata = { title: "รายรับรายจ่าย" };

export default async function MoneyPage({ searchParams }: Search) {
  const { month, add, tab } = await searchParams; // add = มาจากปุ่ม + ให้เปิดฟอร์มนั้นเลย, tab=out = เปิดฝั่งเงินออก
  const m = monthInfo(month), at = Number(m.month.slice(5)), now = today();
  const [plots, categories, sales, days, incomes, expenses, report] = await Promise.all([
    getPlots(), getCategories(), getSales(m.first, m.last), getWorkDays(m.first, m.last), getIncomes(m.first, m.last), getExpenses(m.first, m.last), getMonthlyReport(Number(m.month.slice(0, 4))),
  ]);
  const total = report[at - 1], out = Number(total.wages) + Number(total.expense);
  const waiting = sumWages(toWages(sales, days).filter((w) => !w.paid));
  const detail = (date: string, plot: { name: string } | null, note?: string | null) => [dayMonth(date), plot?.name, note].filter(Boolean).join(" · ");

  const incomeRows: Entry[] = [
    ...sales.map((s) => ({
      key: s.id, date: s.sold_on, icon: Droplet, title: `ขาย${productLabel[s.product]} ${num(s.net_kg, "กก.")}`, detail: detail(s.sold_on, s.plot), amount: s.total_amount,
      href: `/owner/slips?month=${m.month}`,
    })),
    ...incomes.map((i) => ({
      key: i.id, date: i.received_on, icon: HandCoins, title: i.source, detail: detail(i.received_on, i.plot, i.note), amount: i.amount,
      edit: {
        title: "แก้รายรับ", content: (
          <>
            <IncomeForm plots={plots} today={now} income={i} />
            <ActionForm action={deleteIncome} submit="ลบรายการนี้" tone="danger" hidden={{ id: i.id }} confirm={`ลบรายรับ ${i.source} ${baht(i.amount)}?`} />
          </>
        ),
      },
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const expenseRows: Entry[] = [
    ...(total.wages > 0 ? [{ key: "wages", date: m.last, icon: Wallet, title: "ค่าจ้างคนกรีด", detail: `ระบบนับให้ ${waiting > 0 ? `รอจ่าย ${whole(waiting)}` : "จ่ายครบแล้ว"}`, amount: total.wages, href: "/owner/payroll" }] : []),
    ...expenses.map((e) => ({
      key: e.id, date: e.spent_on, icon: expenseIcon(e.category.name), title: e.category.name, detail: detail(e.spent_on, e.plot, e.note), amount: e.amount,
      // ค่าปุ๋ยมาจากบันทึกใส่ปุ๋ย แก้ที่หน้านั้น
      ...([e.fertilizer].flat().some(Boolean) ? { href: `/owner/fertilizer?year=${e.spent_on.slice(0, 4)}` } : {
        edit: {
          title: "แก้รายจ่าย", content: (
            <>
              <ExpenseForm plots={plots} categories={categories} today={now} expense={e} />
              <ActionForm action={deleteExpense} submit="ลบรายการนี้" tone="danger" hidden={{ id: e.id }} confirm={`ลบรายจ่าย ${e.category.name} ${baht(e.amount)}?`} />
            </>
          ),
        },
      }),
    })),
  ];
  const list = (rows: Entry[], side: Side, empty: string) => rows.length
    ? <div className="mt-2"><Entries rows={rows} side={side} /><p className="pt-3 text-center text-sm text-muted">แตะรายการเพื่อดู แก้ไข หรือลบ</p></div>
    : <div className="mt-3.5"><Empty>{empty}</Empty></div>;

  return (
    <div className="space-y-5">
      <PageHeader title="รายรับรายจ่าย"><MonthPicker path="/owner/expenses" month={m.month} query={tab === "out" ? "&tab=out" : ""} /></PageHeader>
      <div className="grid items-center gap-x-6 gap-y-4 lg:grid-cols-2">
        <Profit label={m.month === now.slice(0, 7) ? "เหลือเดือนนี้" : `เหลือเดือน${months[at - 1]}`} value={Number(total.profit)} />
        <div className="space-y-3.5">
          <Flow label="เงินเข้า" value={Number(total.income)} most={Math.max(total.income, out)} fill="bg-brand" text="text-brand" />
          <Flow label="เงินออก" value={out} most={Math.max(total.income, out)} fill="bg-out" text="text-out"
            note={total.wages > 0 && total.expense > 0 ? `ค่าจ้าง ${whole(total.wages)} และรายจ่าย ${whole(total.expense)}` : undefined} />
        </div>
      </div>
      <MoneyTabs key={`${add} ${tab}`} start={add === "expense" || tab === "out" ? "out" : "in"}
        in={
          <>
            <Fold pill="in" title="จดรายรับอื่น" open={add === "income"}>
              <IncomeForm plots={plots} today={now} />
              <p className="mt-4 text-sm text-muted">เงินขายยางไม่ต้องจดที่นี่ ใบเสร็จการขายที่ยืนยันแล้วขึ้นให้เอง</p>
            </Fold>
            {list(incomeRows, "in", "เดือนนี้ยังไม่มีเงินเข้า ใบเสร็จการขายที่ยืนยันแล้วจะขึ้นตรงนี้ให้เอง")}
          </>
        }
        out={
          <>
            <Fold pill="out" title="จดรายจ่าย" open={add === "expense"}>
              <ExpenseForm plots={plots} categories={categories} today={now} />
              <p className="mt-4 text-sm text-muted">ค่าจ้างคนกรีดไม่ต้องจดที่นี่ ระบบนับจากใบเสร็จและวันกรีดให้แล้ว</p>
            </Fold>
            {list(expenseRows, "out", "เดือนนี้ยังไม่มีเงินออก")}
          </>
        }
      />
    </div>
  );
}

// แถบเทียบเงินเข้ากับเงินออก ฝั่งที่มากกว่ายาวเต็ม
function Flow({ label, value, most, fill, text, note }: { label: string; value: number; most: number; fill: string; text: string; note?: string }) {
  return (
    <div>
      <p className="flex items-baseline justify-between gap-3">{label}<strong className={`text-xl font-bold tabular-nums ${text}`}>{amount(value)}</strong></p>
      <span className="mt-1 block h-4.5 overflow-hidden rounded-full bg-tile" aria-hidden><span className={`block h-full rounded-full ${fill}`} style={{ width: `${most > 0 ? (value / most) * 100 : 0}%` }} /></span>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
    </div>
  );
}
