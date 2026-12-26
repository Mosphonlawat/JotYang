"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { tellAdvance, tellPayroll } from "@/features/push/events";
import { action, date, dbFail, deleteRow, done, id, optionalId, optionalText, photoPaths, positive, rpc, saveRow, tidyPhotos, type ActionState } from "@/lib/action";
import { baht } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const createPayroll = action(z.object({ agreement_id: id("คนกรีด"), start: date("วันเริ่ม"), end: date("วันสิ้นสุด") }), async (d) => {
  const supabase = await createClient();
  const res = await supabase.rpc("create_payroll", { p_agreement: d.agreement_id, p_start: d.start, p_end: d.end });
  if (res.error) return dbFail(res.error);
  done("");
  redirect(`/owner/payroll/${res.data}`);
});

const advance = z.object({ id: optionalId, agreement_id: id("คนกรีด"), amount: positive("จำนวนเงิน"), paid_on: date("วันที่ให้"), note: optionalText });

// แก้ได้จนกว่าจะถูกหักในใบค่าจ้างที่จ่ายแล้ว
export const saveAdvance = action(advance, async (row) => {
  const result = await saveRow("advances", row, "เงินเบิก", "แก้ไม่ได้ เงินเบิกนี้ถูกหักในใบค่าจ้างที่จ่ายไปแล้ว");
  return row.id ? result : tellAdvance(result);
});

export const deleteAdvance = async (_: ActionState, form: FormData) => deleteRow("advances", form);

// photos = สลิปโอนเงิน (ไม่มีช่องนี้เลย = ยังไม่ได้รันไฟล์ SQL 013)
export const payPayroll = action(z.object({ id: id("ใบค่าจ้าง"), net: z.coerce.number(), photos: photoPaths.optional() }), async (d) => {
  const supabase = await createClient();
  const { data } = await supabase.from("payrolls").select("net_amount").eq("id", d.id).maybeSingle();
  if (data && Number(data.net_amount) !== d.net) {
    done(""); // มีคนแก้ใบเสร็จหรือวันกรีดหลังเปิดหน้านี้ไว้ ให้หน้าแสดงยอดใหม่
    return { error: `ยอดเปลี่ยนเป็น ${baht(data.net_amount)} แล้ว ตรวจยอดใหม่ก่อนกดอีกครั้ง` };
  }
  const pay = () => rpc("pay_payroll", { p_payroll: d.id, p_photos: d.photos }, "บันทึกว่าจ่ายแล้ว");
  return tellPayroll(await (d.photos ? tidyPhotos("payroll", "payrolls", d.id, d.photos, pay) : pay()), d.id);
});

export const setPayrollPhotos = action(z.object({ id: id("ใบค่าจ้าง"), photos: photoPaths }), async (d) =>
  tidyPhotos("payroll", "payrolls", d.id, d.photos, () => rpc("set_payroll_photos", { p_payroll: d.id, p_photos: d.photos }, "บันทึกสลิปแล้ว")));

export const unpayPayroll = async (_: ActionState, form: FormData) =>
  rpc("unpay_payroll", { p_payroll: form.get("id") }, "กลับเป็นยังไม่จ่ายแล้ว แก้ใบเสร็จและวันกรีดในช่วงนี้ได้");

export const receivePayroll = async (_: ActionState, form: FormData) => tellPayroll(await rpc("receive_payroll", { p_payroll: form.get("id") }, "ยืนยันรับเงินแล้ว"), form.get("id"));

export async function cancelPayroll(_: ActionState, form: FormData) {
  const result = await tidyPhotos("payroll", "payrolls", form.get("id"), [], () => rpc("cancel_payroll", { p_payroll: form.get("id") }, ""));
  return result.error ? result : redirect("/owner/payroll");
}
