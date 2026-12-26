"use server";

import { z } from "zod";
import { tellFertilizer } from "@/features/push/events";
import { action, date, id, optional, optionalId, optionalText, photoPaths, positive, rpc, text, tidyPhotos, type ActionState } from "@/lib/action";

const schema = z.object({
  id: optionalId,
  plot_id: id("แปลง"),
  applied_on: date("วันที่ใส่"),
  formula: text("สูตรปุ๋ย", 80),
  amount_kg: positive("ปริมาณ"),
  remind_months: optional(positive("รอบเตือน")),
  cost: optional(positive("ค่าปุ๋ย")),
  note: optionalText,
  photos: photoPaths.default([]),
});

// ไม่มี id = รายการใหม่ สิทธิ์ การบังคับแนบรูป และการลงรายจ่ายอยู่ในฐานข้อมูล (009_income_edit_profile.sql)
export const saveFertilizer = action(schema, async (d) => {
  const result = await tidyPhotos("fertilizer", "fertilizer_logs", d.id, d.photos, () => rpc("save_fertilizer", {
    p_log: d.id, p_plot: d.plot_id, p_date: d.applied_on, p_formula: d.formula, p_kg: d.amount_kg,
    p_remind_months: d.remind_months, p_note: d.note, p_cost: d.cost, p_photos: d.photos,
  }, d.id ? "แก้บันทึกการใส่ปุ๋ยแล้ว" : d.cost ? "บันทึกแล้ว ค่าปุ๋ยลงเป็นรายจ่ายให้แล้ว" : "บันทึกการใส่ปุ๋ยแล้ว"));
  return d.id ? result : tellFertilizer(result);
});

export const setFertilizerCost = action(z.object({ id: id("รายการ"), cost: positive("ค่าปุ๋ย") }), async (d) =>
  rpc("set_fertilizer_cost", { p_log: d.id, p_cost: d.cost }, "ลงเป็นรายจ่ายแล้ว"));

export const deleteFertilizer = async (_: ActionState, form: FormData) =>
  tidyPhotos("fertilizer", "fertilizer_logs", form.get("id"), [], () => rpc("delete_fertilizer", { p_log: form.get("id") }, "ลบแล้ว"));
