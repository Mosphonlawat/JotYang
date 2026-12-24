import { addDays } from "@/lib/format";
import type { Plot, TappingDay } from "@/types";

// รอบกรีดของแปลง เช่น กรีด 2 วัน เว้น 1 วัน ตั้งครั้งเดียวแล้วคำนวณวันต่อไปได้เรื่อย ๆ
export type Cycle = { start: string; end: string | null; tap: number; rest: number };
export type Shift = { plot_id: string; tap_date: string };

export const cycleOf = (p: Plot): Cycle | null =>
  p.cycle_start && p.cycle_tap ? { start: p.cycle_start, end: p.cycle_end ?? null, tap: p.cycle_tap, rest: p.cycle_rest ?? 0 } : null;

export const cycleText = ({ tap, rest }: Pick<Cycle, "tap" | "rest">) => (rest ? `กรีด\u00a0${tap}\u00a0วัน เว้น\u00a0${rest}\u00a0วัน` : "กรีดทุกวัน");

// วันที่ต้องกรีดตามรอบ ตั้งแต่ from ถึง to
// วันกรีดที่งดแล้วเลือกเลื่อนรอบ (shifted) ไม่นับเป็นความคืบหน้าของรอบ วันถัดไปจึงมาแทนวันนั้น
export function cycleDays(cycle: Cycle, shifted: string[], from: string, to: string) {
  const days: string[] = [];
  const last = cycle.end && cycle.end < to ? cycle.end : to;
  let step = 0; // ตำแหน่งในรอบ: 0 ถึง tap-1 คือวันกรีด ที่เหลือคือวันเว้น
  for (let d = cycle.start; d <= last; d = addDays(d, 1)) {
    const tapping = step < cycle.tap;
    if (tapping && d >= from) days.push(d);
    if (!tapping || !shifted.includes(d)) step = (step + 1) % (cycle.tap + cycle.rest);
  }
  return days;
}

// วันกรีด 3 วันถัดไป ใช้เทียบให้เห็นก่อนเลือกว่าจะเลื่อนรอบไหม
export const nextTapDays = (cycle: Cycle, shifted: string[], after: string) =>
  cycleDays(cycle, shifted, addDays(after, 1), addDays(after, 95)).slice(0, 3);

// รวมวันที่จดจริงกับวันตามรอบที่ยังไม่มีใครจด ทุกหน้าใช้ชุดนี้ เจ้าของกับคนกรีดจึงเห็นตรงกัน
export function withCycle(plots: Plot[], records: TappingDay[], shifts: Shift[], from: string, to: string): TappingDay[] {
  const planned = plots.flatMap((p) => {
    const cycle = cycleOf(p);
    if (!cycle) return [];
    const shifted = shifts.filter((s) => s.plot_id === p.id).map((s) => s.tap_date);
    return cycleDays(cycle, shifted, from, to)
      .filter((d) => !records.some((r) => r.plot_id === p.id && r.tap_date === d))
      .map((d): TappingDay => ({ id: null, plot_id: p.id, tap_date: d, status: "planned", product: null, note: null, plot: { name: p.name } }));
  });
  return [...records, ...planned].sort((a, b) => a.tap_date.localeCompare(b.tap_date) || a.plot.name.localeCompare(b.plot.name, "th"));
}
