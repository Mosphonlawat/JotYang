"use server";

import { z } from "zod";
import { env } from "@/config/env";
import { dbFail, type ActionState } from "@/lib/action";
import { createClient } from "@/lib/supabase/server";
import { sendAll } from "./send";

const schema = z.object({ endpoint: z.url().max(1000), p256dh: z.string().length(87), auth: z.string().length(22) });

// จำเครื่องนี้ไว้ แล้วส่งข้อความแรกไปทันที จะได้เห็นว่าใช้ได้จริง (ใช้กับปุ่มส่งทดสอบด้วย)
export async function savePush(input: z.input<typeof schema>): Promise<ActionState> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: "เบราว์เซอร์นี้ให้ข้อมูลมาไม่ครบ ลองเปิดด้วย Chrome" };
  const device = parsed.data, supabase = await createClient();
  const { error } = await supabase.rpc("save_push", { p_key: env.cronSecret, p_endpoint: device.endpoint, p_p256dh: device.p256dh, p_auth: device.auth });
  if (error) return error.code === "23514" ? { error: "ระบบยังไม่รู้จักผู้ให้บริการแจ้งเตือนของเบราว์เซอร์นี้ ลองเปิดด้วย Chrome" } : dbFail(error);
  const [status] = await sendAll(supabase, [{ device, message: { title: "เปิดแจ้งเตือนแล้ว", body: "เครื่องนี้จะได้รับเรื่องของสวนทันทีที่มีคนจด", url: "/", tag: "test" } }]);
  return status >= 200 && status < 300 ? { ok: "เปิดแจ้งเตือนแล้ว มีข้อความทดสอบเด้งขึ้นมา" } : { error: `ส่งข้อความทดสอบไม่ถึงเครื่องนี้ (รหัส ${status}) ลองปิดแล้วเปิดใหม่` };
}

export async function dropPush(endpoint: string): Promise<ActionState> {
  const { error } = await (await createClient()).rpc("drop_push", { p_endpoints: [String(endpoint)] });
  return error ? dbFail(error) : { ok: "ปิดแจ้งเตือนในเครื่องนี้แล้ว" };
}
