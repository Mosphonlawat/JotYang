"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { plotProducts } from "@/config/labels";
import { action, date, deleteRow, id, optional, optionalId, optionalText, positive, saved, text, type ActionState } from "@/lib/action";
import { createClient } from "@/lib/supabase/server";

const product = z.enum(plotProducts, "เลือกประเภทยาง");

const schema = z.object({
  id: optionalId,
  product,
  name: text("ชื่อแปลง"),
  area_rai: positive("พื้นที่"),
  planted_on: optional(date("วันที่ปลูก")),
  tree_count: optional(positive("จำนวนต้น")),
  note: optionalText,
});

export const savePlot = action(schema, async ({ id: plotId, ...row }) => {
  const plots = (await createClient()).from("plots");
  return saved(await (plotId ? plots.update(row).eq("id", plotId) : plots.insert(row)), "บันทึกแปลงแล้ว");
});

// เลือกประเภทยางจากหน้าปฏิทิน (แปลงที่เพิ่มไว้ก่อนมีช่องนี้)
export const setPlotProduct = action(z.object({ id: id("แปลง"), product }), async (d) => {
  const supabase = await createClient();
  return saved(await supabase.from("plots").update({ product: d.product }).eq("id", d.id), "เลือกประเภทยางแล้ว");
});

export async function deletePlot(_: ActionState, form: FormData) {
  const result = await deleteRow("plots", form);
  return result.error ? result : redirect("/owner/plots");
}
