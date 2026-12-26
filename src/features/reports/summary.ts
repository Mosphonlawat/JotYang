import { shortMonths, whole } from "@/lib/format";
import type { Wage } from "@/features/payroll/wages";
import type { Sale } from "@/features/slips/queries";
import type { Expense, Income, MonthRow, PlotRow, ProductType, SkipReason } from "@/types";

export type Tap = { plot_id: string; tap_date: string; product: ProductType | null; acid_done?: boolean | null };
export type Skip = { tap_date: string; skip_reason?: SkipReason | null };
export type Spent = { amount: number; category: { name: string } };

export type Round = { id: string; plot_name: string; product: ProductType; sold_on: string; days: number; kg: number; amount: number };

// period = ปีหรือเดือน เช่น "2026" หรือ "2026-12"
const during = <T extends { tap_date: string }>(period: string, list: T[]) => list.filter((t) => t.tap_date.startsWith(`${period}-`));
// สองคนกรีดแปลงเดียวกันวันเดียวกันนับเป็นวันเดียว
export const countDates = (list: { tap_date: string }[]) => new Set(list.map((t) => t.tap_date)).size;

export function countTapDays(year: number, taps: Tap[]) {
  const mine = during(String(year), taps);
  return {
    total: countDates(mine),
    byMonth: Array.from({ length: 12 }, (_, i) => countDates(mine.filter((t) => Number(t.tap_date.slice(5, 7)) === i + 1))),
    ofPlot: (plotId: string) => countDates(mine.filter((t) => t.plot_id === plotId)),
  };
}

// วันงดกรีด แยกตามเหตุผล มากไปน้อย (ไม่ได้เลือกเหตุผล = none)
export function countSkips(period: string, skips: Skip[]) {
  const mine = during(period, skips);
  const reasonOf = (s: Skip): SkipReason | "none" => s.skip_reason ?? "none";
  const reasons = [...new Set(mine.map(reasonOf))]
    .map((reason) => ({ reason, days: countDates(mine.filter((s) => reasonOf(s) === reason)) }))
    .sort((a, b) => b.days - a.days);
  return { total: countDates(mine), reasons };
}

// วันกรีดที่ต้องหยอดกรด และวันที่หยอดครบทุกแปลงแล้ว (น้ำยางสดไม่นับ)
export function countAcid(period: string, taps: Tap[]) {
  const tracked = during(period, taps).filter((t) => typeof t.acid_done === "boolean");
  const dates = [...new Set(tracked.map((t) => t.tap_date))];
  return { total: dates.length, done: dates.filter((d) => tracked.every((t) => t.tap_date !== d || t.acid_done)).length };
}

// รอบขาย = แปลงเดียวกัน ผลผลิตเดียวกัน ขายวันเดียวกัน (หลายใบเสร็จรวมเป็นรอบเดียว)
// วันกรีดของรอบ = วันที่กรีดผลผลิตนั้น หลังขายรอบก่อนจนถึงวันขายรอบนี้
// ต้องส่งข้อมูลของปีก่อนมาด้วย รอบแรกของปีจะได้เริ่มนับถูกวัน
export function toRounds(year: number, taps: Tap[], sales: Sale[]): Round[] {
  const rounds: Round[] = [];
  const latest = new Map<string, Round>();
  for (const s of [...sales].sort((a, b) => a.sold_on.localeCompare(b.sold_on))) {
    const key = `${s.plot_id}:${s.product}`;
    const previous = latest.get(key);
    if (previous?.sold_on === s.sold_on) {
      previous.kg += Number(s.billable_kg);
      previous.amount += Number(s.total_amount);
      continue;
    }
    const days = countDates(taps.filter((t) =>
      t.plot_id === s.plot_id && t.product === s.product && t.tap_date <= s.sold_on && (!previous || t.tap_date > previous.sold_on)));
    const round = {
      id: `${key}:${s.sold_on}`, plot_name: s.plot.name, product: s.product, sold_on: s.sold_on,
      days, kg: Number(s.billable_kg), amount: Number(s.total_amount),
    };
    latest.set(key, round);
    rounds.push(round);
  }
  return rounds.filter((r) => r.sold_on.startsWith(`${year}-`)).reverse();
}

export function averageRounds(rounds: Round[]) {
  const average = (list: Round[], key: "days" | "kg" | "amount") => list.reduce((t, r) => t + r[key], 0) / list.length;
  return [...new Set(rounds.map((r) => r.product))].map((product) => {
    const all = rounds.filter((r) => r.product === product);
    const logged = all.filter((r) => r.days > 0); // รอบที่ไม่ได้จดวันกรีดไม่เอามาถ่วงค่าเฉลี่ย
    return {
      product, count: all.length, logged: logged.length,
      days: logged.length ? average(logged, "days") : null, kg: average(all, "kg"), amount: average(all, "amount"),
    };
  }).sort((a, b) => b.amount * b.count - a.amount * a.count);
}

export function sumByCategory(spent: Spent[]) {
  const totals = new Map<string, number>();
  for (const s of spent) totals.set(s.category.name, (totals.get(s.category.name) ?? 0) + Number(s.amount));
  return [...totals].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
}

// รายแปลงของช่วงที่ส่งมา คิดแบบเดียวกับ report_plots ในฐานข้อมูล รายการที่ไม่ระบุแปลงอยู่ท้ายสุด
export function plotRows(sales: Sale[], wages: Wage[], expenses: Expense[], incomes: Income[]): PlotRow[] {
  const found = new Map<string | null, PlotRow>();
  const add = (item: { plot_id: string | null; plot: { name: string } | null }, key: "income" | "wages" | "expense" | "kg", value: number) => {
    const row = found.get(item.plot_id) ?? { plot_id: item.plot_id, plot_name: item.plot?.name ?? "ส่วนกลาง ไม่ระบุแปลง", area_rai: null, kg_per_rai: null, income: 0, wages: 0, expense: 0, profit: 0, kg: 0 };
    row[key] += Number(value);
    row.profit = row.income - row.wages - row.expense;
    found.set(item.plot_id, row);
  };
  for (const s of sales) { add(s, "income", s.total_amount); add(s, "kg", s.billable_kg); }
  for (const w of wages) add(w, "wages", w.amount);
  for (const e of expenses) add(e, "expense", e.amount);
  for (const i of incomes) add(i, "income", i.amount);
  return [...found.values()].sort((a, b) => Number(!a.plot_id) - Number(!b.plot_id) || a.plot_name.localeCompare(b.plot_name, "th"));
}

// ---------- เทียบกับช่วงก่อน ----------
type Money = Pick<MonthRow, "income" | "wages" | "expense" | "profit">;

export const totals = (months: MonthRow[]): Money => {
  const sum = (key: keyof Money) => months.reduce((t, m) => t + Number(m[key]), 0);
  return { income: sum("income"), wages: sum("wages"), expense: sum("expense"), profit: sum("profit") };
};

// ไม่มีเงินเข้าออกเลย = ยังไม่ได้เริ่มจด หรือเป็นช่วงพักกรีด
export const hasMoney = (m: Money) => Number(m.income) !== 0 || Number(m.wages) !== 0 || Number(m.expense) !== 0;

export type Note = { text: string; up?: boolean }; // up = มากกว่าช่วงก่อน ไม่มีเลย = ยังบอกไม่ได้

// ช่วงที่ยังไม่จบ (open) แล้วยอดยังน้อยกว่า บอกแค่ยอดของช่วงก่อน เพราะยังเพิ่มได้อีก
export function versus(profit: number, name: string, before: number, open: boolean): Note {
  const diff = Math.round(profit) - Math.round(before);
  if (!diff) return { text: `เท่ากับ${name}` };
  if (diff < 0 && open) return { text: `${name.trim()}${before < 0 ? "ขาดทุน" : "ได้"} ${whole(Math.abs(before))} บาท` };
  return { text: `${diff > 0 ? "มากกว่า" : "น้อยกว่า"}${name} ${whole(Math.abs(diff))} บาท`, up: diff > 0 };
}

// ก่อนเดือนนี้ยังไม่เคยจดเลย (ดูย้อนถึงต้นปีก่อน)
export const isFirstMonth = (month: number, year: MonthRow[], lastYear: MonthRow[]) =>
  hasMoney(year[month - 1]) && ![...lastYear, ...year.slice(0, month - 1)].some(hasMoney);

// กำไรของเดือน (1-12) เทียบเดือนเดียวกันของปีก่อน ถ้าปีก่อนยังไม่ได้จดเทียบเดือนก่อนแทน ไม่มีให้เทียบเลย = null
export function monthVersus(month: number, year: MonthRow[], lastYear: MonthRow[], open: boolean): Note | null {
  const same = lastYear[month - 1], previous = month > 1 ? year[month - 2] : lastYear[11];
  const profit = Number(year[month - 1].profit);
  if (hasMoney(same)) return versus(profit, `\u00a0${shortMonths[month - 1]} ปีก่อน`, Number(same.profit), open);
  if (hasMoney(previous)) return versus(profit, "เดือนก่อน", Number(previous.profit), open);
  return isFirstMonth(month, year, lastYear) ? { text: "เดือนแรกที่จด" } : null;
}

// ---------- ราคาขายเฉลี่ยต่อกิโล ----------
// แต่ละผลผลิต 12 เดือน เดือนที่ไม่ได้ขาย = null เรียงจากที่ขายได้เงินมากสุด (น้ำยางสดคิดต่อกิโลเนื้อยางแห้ง)
export function priceByMonth(year: number, sales: Sale[]) {
  const mine = sales.filter((s) => s.sold_on.startsWith(`${year}-`));
  const sum = (list: Sale[], key: "total_amount" | "billable_kg") => list.reduce((t, s) => t + Number(s[key]), 0);
  return [...new Set(mine.map((s) => s.product))].map((product) => {
    const all = mine.filter((s) => s.product === product);
    const prices = Array.from({ length: 12 }, (_, i) => {
      const list = all.filter((s) => Number(s.sold_on.slice(5, 7)) === i + 1);
      return list.length ? sum(list, "total_amount") / sum(list, "billable_kg") : null;
    });
    return { product, amount: sum(all, "total_amount"), average: sum(all, "total_amount") / sum(all, "billable_kg"), prices, best: prices.reduce<number>((b, p, i) => (p !== null && p > (prices[b] ?? 0) ? i : b), 0) };
  }).sort((a, b) => b.amount - a.amount);
}
