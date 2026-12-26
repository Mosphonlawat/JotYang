import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import Link from "@/components/link";
import { SheetButton } from "@/components/sheet-button";
import { Card, Empty, Figures, Fold, MonthPicker, PageHeader } from "@/components/ui";
import { productLabel } from "@/config/labels";
import { deleteExpense } from "@/features/expenses/actions";
import { Entries, type Entry } from "@/features/expenses/entries";
import { ExpenseForm } from "@/features/expenses/expense-form";
import { MoneyTabs } from "@/features/expenses/money-tabs";
import { getCategories, getExpenses } from "@/features/expenses/queries";
import { deleteIncome } from "@/features/incomes/actions";
import { IncomeForm } from "@/features/incomes/income-form";
import { getIncomes } from "@/features/incomes/queries";
import { getPlots } from "@/features/plots/queries";
import { getMonthlyReport } from "@/features/reports/queries";
import { getSales } from "@/features/slips/queries";
import { baht, monthInfo, num, thaiDate, today } from "@/lib/format";
import type { Search } from "@/lib/query";

export const metadata: Metadata = { title: "รายรับรายจ่าย" };

const link = "flex min-h-9 items-center text-sm font-semibold text-brand underline";

export default async function MoneyPage({ searchParams }: Search) {
  const { month, add } = await searchParams; // add = มาจากปุ่ม + ให้เปิดฟอร์มนั้นเลย
  const m = monthInfo(month);
  const now = today();
  const [plots, categories, sales, incomes, expenses, report] = await Promise.all([
    getPlots(), getCategories(), getSales(m.first, m.last), getIncomes(m.first, m.last), getExpenses(m.first, m.last), getMonthlyReport(Number(m.month.slice(0, 4))),
  ]);
  const total = report.find((r) => r.month === Number(m.month.slice(5)))!;
  const place = (plot: { name: string } | null) => plot?.name ?? "ส่วนกลาง";
  const join = (...parts: (string | null)[]) => parts.filter(Boolean).join(" · ");

  const incomeRows: Entry[] = [
    ...sales.map((s) => ({
      key: s.id, date: s.sold_on, title: `ขาย${productLabel[s.product]}`, detail: join(thaiDate(s.sold_on), s.plot.name, `${num(s.net_kg)}\u00a0กก.`), amount: s.total_amount,
      actions: <Link className={link} href={`/owner/slips?month=${m.month}`}>ดูหรือแก้ที่ใบเสร็จ</Link>,
    })),
    ...incomes.map((i) => ({
      key: i.id, date: i.received_on, title: i.source, detail: join(thaiDate(i.received_on), place(i.plot), i.note), amount: i.amount,
      actions: (
        <>
          <SheetButton title="แก้รายรับ"><IncomeForm plots={plots} today={now} income={i} /></SheetButton>
          <ActionForm action={deleteIncome} submit="ลบ" tone="danger" className="compact" hidden={{ id: i.id }} confirm={`ลบรายรับ ${i.source} ${baht(i.amount)}?`} />
        </>
      ),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const expenseRows: Entry[] = expenses.map((e) => {
    const fromFertilizer = [e.fertilizer].flat().some(Boolean);
    return {
      key: e.id, date: e.spent_on, title: e.category.name, detail: join(thaiDate(e.spent_on), place(e.plot), e.note), amount: e.amount,
      actions: fromFertilizer ? <Link className={link} href={`/owner/fertilizer?year=${e.spent_on.slice(0, 4)}`}>ดูหรือแก้ที่หน้าใส่ปุ๋ย</Link> : (
        <>
          <SheetButton title="แก้รายจ่าย"><ExpenseForm plots={plots} categories={categories} today={now} expense={e} /></SheetButton>
          <ActionForm action={deleteExpense} submit="ลบ" tone="danger" className="compact" hidden={{ id: e.id }} confirm={`ลบรายจ่าย ${e.category.name} ${baht(e.amount)}?`} />
        </>
      ),
    };
  });
  const byCategory = new Map<string, number>();
  for (const e of expenses) byCategory.set(e.category.name, (byCategory.get(e.category.name) ?? 0) + Number(e.amount));

  return (
    <div className="space-y-4">
      <PageHeader title="รายรับรายจ่าย"><MonthPicker path="/owner/expenses" month={m.month} /></PageHeader>
      <Card>
        <Figures items={[
          { label: "รายรับ", value: baht(total.income) },
          { label: "รายจ่าย", value: baht(total.expense) },
          { label: "ค่าจ้างคนกรีด", value: baht(total.wages) },
          { label: "เหลือเดือนนี้", value: baht(total.profit) },
        ]} />
      </Card>
      <MoneyTabs key={add} start={add === "income" ? "income" : "expense"}
        income={{
          label: "รายรับ", total: baht(total.income), content: (
            <>
              <Fold title="จดรายรับอื่น" open={add === "income"}>
                <IncomeForm plots={plots} today={now} />
                <p className="mt-4 text-sm text-muted">เงินขายยางไม่ต้องจดที่นี่ ใบเสร็จการขายที่ยืนยันแล้วขึ้นให้เอง</p>
              </Fold>
              <Card title="รายรับ">{incomeRows.length ? <Entries rows={incomeRows} sign="+" /> : <Empty>เดือนนี้ยังไม่มีรายรับ</Empty>}</Card>
            </>
          ),
        }}
        expense={{
          label: "รายจ่าย", total: baht(total.expense), content: (
            <>
              <Fold title="จดรายจ่าย" open={add === "expense"}>
                <ExpenseForm plots={plots} categories={categories} today={now} />
                <p className="mt-4 text-sm text-muted">ค่าจ้างคนกรีดไม่ต้องจดที่นี่ ระบบนับจากใบเสร็จและวันกรีดให้แล้ว</p>
              </Fold>
              <Card title="รายจ่าย">{expenseRows.length ? <Entries rows={expenseRows} sign="-" /> : <Empty>เดือนนี้ยังไม่มีรายจ่าย</Empty>}</Card>
              {byCategory.size > 1 && (
                <Card title="รายจ่ายรวมตามหมวด">
                  <dl className="space-y-2">
                    {[...byCategory].sort((a, b) => b[1] - a[1]).map(([name, amount]) => (
                      <div key={name} className="flex justify-between gap-3"><dt className="min-w-0 wrap-anywhere">{name}</dt><dd className="tabular-nums">{baht(amount)}</dd></div>
                    ))}
                  </dl>
                </Card>
              )}
            </>
          ),
        }}
      />
    </div>
  );
}
