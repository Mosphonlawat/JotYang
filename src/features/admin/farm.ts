import "server-only";
import { getAgreements } from "@/features/agreements/queries";
import { getExpenses } from "@/features/expenses/queries";
import { getFertilizerLogs } from "@/features/fertilizer/queries";
import { getIncomes } from "@/features/incomes/queries";
import { getPayrolls } from "@/features/payroll/queries";
import { getPlots } from "@/features/plots/queries";
import { getSlips } from "@/features/slips/queries";
import { getTappingDays } from "@/features/tapping/queries";
import type { monthInfo } from "@/lib/format";
import { rows, withPhotos } from "@/lib/query";
import type { Profile } from "@/types";

const total = <T>(list: T[], amount: (item: T) => number) => list.reduce((t, item) => t + Number(amount(item)), 0);

// ข้อมูลหนึ่งสวนหนึ่งเดือนให้ผู้ดูแลระบบดู ใช้ตัวดึงข้อมูลชุดเดียวกับหน้าของเจ้าของ (ผู้ดูแลเห็นทุกสวน จึงคัดเฉพาะของเจ้าของคนนี้)
export async function getFarm(ownerId: string, m: ReturnType<typeof monthInfo>) {
  const farmPlots = getPlots().then((list) => list.filter((p) => p.owner_id === ownerId));
  const [owner, plots, days, allAgreements, allPayrolls, allSlips, allIncomes, allExpenses, allLogs] = await Promise.all([
    rows<Profile | null>((db) => db.from("profiles").select("*").eq("id", ownerId).eq("role", "owner").maybeSingle()),
    farmPlots, farmPlots.then((plots) => getTappingDays(plots, m.first, m.last)), getAgreements(), getPayrolls(), getSlips(m.first, m.last), getIncomes(m.first, m.last), getExpenses(m.first, m.last), getFertilizerLogs(Number(m.month.slice(0, 4))),
  ]);
  if (!owner) return null;

  const here = (item: { plot_id: string }) => plots.some((p) => p.id === item.plot_id);
  const agreements = allAgreements.filter(here), slips = allSlips.filter(here);
  const incomes = allIncomes.filter((i) => i.owner_id === ownerId), expenses = allExpenses.filter((e) => e.owner_id === ownerId);
  const payrolls = allPayrolls.filter((p) => agreements.some((a) => a.id === p.agreement_id) && p.period_start <= m.last && p.period_end >= m.first);
  const logs = allLogs.filter((l) => here(l) && l.applied_on.startsWith(m.month));
  const paid = await withPhotos("payroll", payrolls);

  // คิดแบบเดียวกับรายงานของเจ้าของ: นับใบเสร็จที่ยืนยันแล้ว และค่าจ้างตามวันที่เกิดงาน
  const sold = slips.filter((s) => s.status === "confirmed");
  const wageOf = new Map(agreements.map((a) => [a.id, Number(a.daily_wage ?? 0)]));
  const daily = total(days.filter((d) => d.status === "done").flatMap((d) => d.workers ?? []), (w) => wageOf.get(w.agreement_id) ?? 0);
  const income = total(sold, (s) => s.total_amount) + total(incomes, (i) => i.amount);
  const wages = total(sold, (s) => s.tapper_amount) + daily, expense = total(expenses, (e) => e.amount);

  return { owner, plots, agreements, slips, incomes, expenses, payrolls: paid, logs, days, income, wages, expense };
}
