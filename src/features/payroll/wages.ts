import type { Sale } from "@/features/slips/queries";
import type { WorkDay } from "@/features/tapping/queries";
import { isPaid } from "./is-paid";

export type Wage = { date: string; plot_id: string; plot: { name: string }; amount: number; paid: boolean };

// ค่าจ้างทีละก้อนตามวันที่เกิดงาน: ส่วนแบ่งจากใบเสร็จ และค่าแรงรายวัน (คิดแบบเดียวกับรายงานในฐานข้อมูล)
export const toWages = (sales: Sale[], days: WorkDay[]): Wage[] => [
  ...sales.map((s) => ({ date: s.sold_on, plot_id: s.plot_id, plot: s.plot, amount: Number(s.tapper_amount), paid: isPaid(s) })),
  ...days.filter((d) => d.status === "done").flatMap((d) => d.workers
    .filter((w) => w.agreement?.kind === "daily")
    .map((w) => ({ date: d.tap_date, plot_id: d.plot_id, plot: d.plot, amount: Number(w.agreement!.daily_wage), paid: isPaid(w) }))),
];

export const sumWages = (wages: Wage[]) => wages.reduce((t, w) => t + w.amount, 0);
