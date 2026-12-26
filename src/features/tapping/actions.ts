"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { tellTapping } from "@/features/push/events";
import { action, date, id, optional, optionalText, rpc, type ActionState } from "@/lib/action";
import { requireRole } from "@/lib/auth";

const target = z.object({ plot_id: id("แปลง"), date: date("วันที่") });
const yesNo = z.enum(["yes", "no"]);
const rpcAndTell = async (...args: Parameters<typeof rpc>) => tellTapping(await rpc(...args)); // แจ้งเตือนทุกคนในแปลงด้วย

// กรีดแล้ว / งดกรีด จากปฏิทิน ผลผลิตและรายชื่อคนกรีดเอาจากแปลงในฐานข้อมูล
export const recordTapping = action(target.extend({
  status: z.enum(["done", "skipped"]), reason: optional(z.enum(["rain", "rest", "busy", "other"])), shift: yesNo.optional(),
}), async (d) => rpcAndTell("record_tapping", { p_plot: d.plot_id, p_date: d.date, p_status: d.status, p_reason: d.reason, p_shift: d.shift === "yes" },
  d.status === "done" ? "จดว่ากรีดแล้ว" : "จดว่างดกรีดแล้ว"));

// งดกรีดจากหน้าหลัก: จดแล้วพาไปหน้าต่างของวันนั้น เพื่อเลือกเหตุผลและเลือกว่าจะเลื่อนรอบไหม
export async function skipFromHome(prev: ActionState, form: FormData): Promise<ActionState> {
  const [{ role }, result] = await Promise.all([requireRole("owner", "tapper"), recordTapping(prev, form)]);
  if (result.error) return result;
  const day = String(form.get("date"));
  redirect(`/${role}/tapping?month=${day.slice(0, 7)}&day=${day}&plot=${form.get("plot_id")}`);
}

// ใครไม่มาเอาชื่อออก หรือใส่กลับ
export const setWorker = action(z.object({ id: id("วัน"), agreement_id: id("คนกรีด"), here: yesNo }), async (d) =>
  rpc("set_worker", { p_day: d.id, p_agreement: d.agreement_id, p_here: d.here === "yes" }, d.here === "yes" ? "ใส่ชื่อแล้ว" : "เอาชื่อออกแล้ว"));

// เพิ่มวันกรีดนอกรอบทีละวัน
export const planDay = action(target, async (d) => rpcAndTell("plan_day", { p_plot: d.plot_id, p_date: d.date }, "ใส่ในตารางกรีดแล้ว"));

const whole = (label: string, min: number) => z.coerce.number().int(`${label}ต้องเป็นจำนวนเต็ม`).min(min, `${label}ไม่ถูกต้อง`).max(30, `${label}ไม่เกิน 30`);

export const setCycle = action(z.object({
  plot_id: id("แปลง"), tap: whole("วันกรีด", 1), rest: whole("วันเว้น", 0), start: date("วันเริ่ม"), end: optional(date("วันสิ้นสุด")),
}).refine((d) => !d.end || d.end >= d.start, "วันสิ้นสุดต้องไม่อยู่ก่อนวันเริ่ม"), async (d) =>
  rpcAndTell("set_cycle", { p_plot: d.plot_id, p_start: d.start, p_end: d.end, p_tap: d.tap, p_rest: d.rest }, "ตั้งรอบกรีดแล้ว ทุกคนในแปลงเห็นตารางนี้"));

export const stopCycle = action(z.object({ plot_id: id("แปลง") }), async (d) => rpcAndTell("stop_cycle", { p_plot: d.plot_id }, "หยุดรอบกรีดแล้ว"));

// ids คั่นด้วยจุลภาค บันทึกหลายวันพร้อมกันได้
const ids = z.string().transform((v) => v.split(",")).pipe(z.array(z.uuid("ข้อมูลไม่ถูกต้อง")).min(1).max(200));
export const setAcid = action(z.object({ ids, done: yesNo }), async (d) =>
  rpc("set_acid", { p_days: d.ids, p_done: d.done === "yes" }, d.done === "yes" ? "จดว่าหยอดกรดแล้ว" : "จดว่ายังไม่หยอดกรด"));

export const setTappingNote = action(z.object({ id: id("วัน"), note: optionalText }), async (d) =>
  rpc("set_tapping_note", { p_day: d.id, p_note: d.note }, "บันทึกหมายเหตุแล้ว"));

export const clearTapping = action(z.object({ id: id("วัน") }), async (d) => rpcAndTell("clear_tapping", { p_day: d.id }, "ยกเลิกแล้ว"));
