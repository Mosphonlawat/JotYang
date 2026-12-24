import type { ProductType, SkipReason } from "@/types";

export type Tap = { plot_id: string; tap_date: string; product: ProductType | null; acid_done?: boolean | null };
export type Skip = { tap_date: string; skip_reason?: SkipReason | null };
export type Sale = { plot_id: string; sold_on: string; product: ProductType; billable_kg: number; total_amount: number; plot: { name: string } };
export type Spent = { amount: number; category: { name: string } };

export type Round = { id: string; plot_name: string; product: ProductType; sold_on: string; days: number; kg: number; amount: number };

const inYear = <T extends { tap_date: string }>(year: number, list: T[]) => list.filter((t) => t.tap_date.startsWith(`${year}-`));
// สองคนกรีดแปลงเดียวกันวันเดียวกันนับเป็นวันเดียว
const countDates = (list: { tap_date: string }[]) => new Set(list.map((t) => t.tap_date)).size;

export function countTapDays(year: number, taps: Tap[]) {
  const mine = inYear(year, taps);
  return {
    total: countDates(mine),
    byMonth: Array.from({ length: 12 }, (_, i) => countDates(mine.filter((t) => Number(t.tap_date.slice(5, 7)) === i + 1))),
    ofPlot: (plotId: string) => countDates(mine.filter((t) => t.plot_id === plotId)),
  };
}

// วันงดกรีด แยกตามเหตุผล มากไปน้อย (ไม่ได้เลือกเหตุผล = none)
export function countSkips(year: number, skips: Skip[]) {
  const mine = inYear(year, skips);
  const reasonOf = (s: Skip): SkipReason | "none" => s.skip_reason ?? "none";
  const reasons = [...new Set(mine.map(reasonOf))]
    .map((reason) => ({ reason, days: countDates(mine.filter((s) => reasonOf(s) === reason)) }))
    .sort((a, b) => b.days - a.days);
  return { total: countDates(mine), reasons };
}

// วันกรีดที่ต้องหยอดกรด และวันที่หยอดครบทุกแปลงแล้ว (น้ำยางสดไม่นับ)
export function countAcid(year: number, taps: Tap[]) {
  const tracked = inYear(year, taps).filter((t) => typeof t.acid_done === "boolean");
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
