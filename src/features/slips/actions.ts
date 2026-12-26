"use server";

import { z } from "zod";
import { tellSlip } from "@/features/push/events";
import { action, date, dbFail, done, optional, optionalId, optionalText, positive, rpc, saveRow, work, type ActionState } from "@/lib/action";
import { createClient } from "@/lib/supabase/server";

const schema = z
  .object({
    id: optionalId,
    work,
    sold_on: date("วันที่ขาย"),
    product: z.enum(["latex", "cup_lump", "sheet", "scrap"]),
    gross_kg: positive("น้ำหนักรวม"),
    tare_kg: z.preprocess((v) => (v === "" ? 0 : v), z.coerce.number().min(0, "น้ำหนักภาชนะไม่ถูกต้อง")),
    drc_pct: optional(positive("% DRC")),
    price_per_kg: positive("ราคา"),
    photo_path: optionalText,
    note: optionalText,
  })
  .refine((d) => d.gross_kg > d.tare_kg, "น้ำหนักรวมต้องมากกว่าน้ำหนักภาชนะ")
  .refine((d) => d.product !== "latex" || d.drc_pct, "น้ำยางสดต้องใส่ % DRC")
  .refine((d) => !d.drc_pct || d.drc_pct <= 100, "% DRC ต้องไม่เกิน 100");

// ยอดเงินและส่วนแบ่งคำนวณโดย trigger ในฐานข้อมูล (009_income_edit_profile.sql)
export const saveSlip = action(schema, async ({ work: w, photo_path, ...slip }) => {
  const supabase = await createClient();
  // เปลี่ยนรูป: จำรูปเดิมไว้ บันทึกได้แล้วค่อยลบ
  const old = slip.id && photo_path ? (await supabase.from("weigh_slips").select("photo_path").eq("id", slip.id).maybeSingle()).data?.photo_path : null;
  const row = { ...slip, ...w, ...(photo_path && { photo_path }) };
  const result = await saveRow("weigh_slips", row, "ใบเสร็จ", "แก้ไม่ได้ ใบเสร็จนี้ยืนยันหรือจ่ายค่าจ้างไปแล้ว");
  if (result.ok && old) await supabase.storage.from("slips").remove([old]);
  return tellSlip(result, slip.id);
});

export const confirmSlip = async (_: ActionState, form: FormData) => tellSlip(await rpc("confirm_slip", { p_slip: form.get("id") }, "ยืนยันแล้ว"), form.get("id"), true);

export async function deleteSlip(_: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("weigh_slips").delete().eq("id", String(form.get("id"))).select("photo_path");
  if (error) return dbFail(error);
  if (!data.length) return { error: "ลบไม่ได้ ใบเสร็จนี้ยืนยันหรือจ่ายค่าจ้างไปแล้ว" };
  if (data[0].photo_path) await supabase.storage.from("slips").remove([data[0].photo_path]);
  return done("ลบใบเสร็จแล้ว");
}
