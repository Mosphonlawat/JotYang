"use server";

import { redirect } from "next/navigation";
import { inviteSchema } from "@/features/agreements/schema";
import { tellAgreement } from "@/features/push/events";
import { action, rpc, type ActionState } from "@/lib/action";
import { readCode } from "@/lib/invite-code";

export const createInvite = action(inviteSchema, async (d) =>
  rpc("create_invite", { p_plot: d.plot_id, p_kind: d.kind, p_rate: d.rate, p_start: d.start_date }, "สร้างแล้ว ส่งลิงก์หรือให้สแกน QR ได้เลย"));

export const cancelInvite = async (_: ActionState, form: FormData) => rpc("cancel_invite", { p_invite: form.get("id") }, "ยกเลิกโค้ดแล้ว");

export async function openInvite(_: ActionState, form: FormData): Promise<ActionState> {
  const code = readCode(String(form.get("code") ?? ""));
  if (!code) return { error: "โค้ดไม่ถูกต้อง ต้องเป็นตัวอักษรและตัวเลขรวม 8 ตัว" };
  redirect(`/join/${code}`);
}

export async function acceptInvite(_: ActionState, form: FormData) {
  const result = await tellAgreement(await rpc("accept_invite", { p_code: form.get("code") }, ""), "join");
  return result.error ? result : redirect("/tapper?joined=1");
}
