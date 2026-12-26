import "server-only";
import { after } from "next/server";
import { env } from "@/config/env";
import type { ActionState } from "@/lib/action";
import { createLateClient } from "@/lib/supabase/server";
import type { Role } from "@/types";
import { encrypt, signature, type Device } from "./crypto";

export type Message = { title: string; body: string; url: string; tag?: string }; // tag เดียวกัน = แทนที่ข้อความเก่าที่ยังไม่ได้อ่าน
export type Db = Awaited<ReturnType<typeof createLateClient>>;

async function send(device: Device, message: Message) {
  try {
    const res = await fetch(device.endpoint, {
      method: "POST", redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(8000), body: new Uint8Array(encrypt(JSON.stringify(message), device)),
      // เครื่องปิดอยู่ให้เก็บไว้ส่งได้ 12 ชั่วโมง, high = ปลุกมือถือที่พักหน้าจออยู่
      headers: { Authorization: signature(device.endpoint), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "43200", Urgency: "high" },
    });
    return res.status;
  } catch {
    return 0; // ติดต่อผู้ให้บริการไม่ได้
  }
}

// ส่งพร้อมกันทุกเครื่อง คืนรหัสตอบกลับของแต่ละเครื่อง เครื่องที่เลิกรับไปแล้ว (404, 410) ลบออกจากฐานข้อมูลให้
export async function sendAll(db: Pick<Db, "rpc">, list: { device: Device; message: Message }[]) {
  const status = await Promise.all(list.map(({ device, message }) => send(device, message)));
  const gone = (s: number) => s === 404 || s === 410;
  const endpoints = list.flatMap(({ device }, i) => (gone(status[i]) ? device.endpoint : []));
  if (endpoints.length) await db.rpc("drop_push", { p_endpoints: endpoints, p_key: env.cronSecret });
  const failed = status.filter((s) => !gone(s) && (s < 200 || s > 299));
  if (failed.length) console.error("ส่งแจ้งเตือนไม่สำเร็จ รหัสตอบกลับ:", failed.join(", "));
  return status;
}

type News = { to: { p_plot: string } | { p_agreement: string }; write: (role: Role) => Message };

// แจ้งอีกฝ่ายเมื่อบันทึกสำเร็จ ทำหลังตอบหน้าเว็บไปแล้ว การบันทึกจึงไม่ช้าลง และส่งไม่ได้ก็ไม่กระทบสิ่งที่บันทึก
// find = อ่านรายการที่เพิ่งบันทึกมาเขียนข้อความ คืนค่าว่าง = เรื่องนี้ไม่ต้องแจ้ง
export async function tell(result: ActionState, find: (db: Db) => Promise<News | null>) {
  if (result.error || !env.cronSecret) return result;
  const db = await createLateClient();
  after(async () => {
    try {
      const news = await find(db);
      if (!news) return;
      const { data, error } = await db.rpc("push_targets", { p_key: env.cronSecret, ...news.to });
      if (error) throw error;
      await sendAll(db, (data as (Device & { role: Role })[]).map((device) => ({ device, message: news.write(device.role) })));
    } catch (error) {
      console.error("ส่งแจ้งเตือนไม่ได้:", error);
    }
  });
  return result;
}
