"use server";

import { tellAgreement } from "@/features/push/events";
import { action, rpc, type ActionState } from "@/lib/action";
import { agreementSchema } from "./schema";

export const createAgreement = action(agreementSchema, async (d) =>
  tellAgreement(await rpc("create_agreement", { p_plot: d.plot_id, p_phone: d.phone, p_kind: d.kind, p_rate: d.rate, p_start: d.start_date }, "ส่งข้อตกลงให้คนกรีดแล้ว รอตอบรับ"), "offer"));

export async function respondAgreement(_: ActionState, form: FormData) {
  const accept = form.get("accept") === "yes";
  return tellAgreement(await rpc("respond_agreement", { p_agreement: form.get("id"), p_accept: accept }, accept ? "ยอมรับข้อตกลงแล้ว" : "ปฏิเสธข้อตกลงแล้ว"), "answer", form.get("id"));
}

export const endAgreement = async (_: ActionState, form: FormData) =>
  tellAgreement(await rpc("end_agreement", { p_agreement: form.get("id") }, "สิ้นสุดข้อตกลงแล้ว"), "end", form.get("id"));
