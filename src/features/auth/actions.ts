"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/config/env";
import { action, authFail, loginPhone, newPassword, phone, rpc, text, type ActionState } from "@/lib/action";
import { safeNext } from "@/lib/invite-code";
import { createClient } from "@/lib/supabase/server";

// ผู้ใช้แก้เองไม่ได้ ต้องให้คนดูแลเว็บไปตั้งค่าใน Supabase
const notReady = (what: string) => `${what} ให้ผู้ดูแลเว็บทำตาม README หัวข้อ "ตั้งค่าการเข้าสู่ระบบ"`;
const confirmOn = notReady("ใน Supabase ยังเปิด Enable phone confirmations อยู่");

const reasons = {
  email_not_confirmed: "ยังไม่ได้ยืนยันอีเมล เปิดลิงก์ในกล่องจดหมายก่อน",
  user_already_exists: "เบอร์นี้มีบัญชีอยู่แล้ว ให้กดเข้าสู่ระบบด้านล่าง",
  signup_disabled: "ระบบปิดรับสมัครอยู่",
  weak_password: "รหัสผ่านเดาง่ายเกินไป",
  over_request_rate_limit: "ลองหลายครั้งเกินไป รอ 5 นาทีแล้วลองใหม่",
  phone_provider_disabled: notReady("ยังไม่ได้เปิดการเข้าด้วยเบอร์โทรใน Supabase"),
  sms_send_failed: confirmOn,
};

// กลับไปหน้าคำเชิญที่ค้างไว้ ถ้ามี
const enter = (form: FormData) => redirect(safeNext(form.get("next")) ?? "/");

// ช่องเดียวใส่ได้ทั้งเบอร์โทรและอีเมล มี @ คืออีเมล
const signInSchema = z.object({ account: text("เบอร์โทรหรืออีเมล", 200), password: z.string().min(1, "กรอกรหัสผ่าน") });

export const signIn = action(signInSchema, async ({ account, password }, form) => {
  const isEmail = account.includes("@");
  const id = (isEmail ? z.email() : phone).safeParse(account);
  if (!id.success) return { error: "เบอร์โทรหรืออีเมลไม่ถูกต้อง" };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ ...(isEmail ? { email: account } : { phone: loginPhone(id.data) }), password });
  const wrong = { invalid_credentials: `${isEmail ? "อีเมล" : "เบอร์โทร"}หรือรหัสผ่านไม่ถูกต้อง` };
  return error ? authFail(error, { ...reasons, ...wrong }, "เข้าสู่ระบบไม่ได้ ลองใหม่อีกครั้ง") : enter(form);
});

const profileSchema = z.object({
  full_name: text("ชื่อ"),
  phone,
  role: z.enum(["owner", "tapper"], "เลือกว่าเป็นเจ้าของสวนหรือคนกรีดยาง"),
});

export const signUp = action(profileSchema.extend({ password: newPassword }), async ({ password, ...profile }, form) => {
  const supabase = await createClient();
  // ฐานข้อมูลสร้างโปรไฟล์จาก data ให้เอง (private.handle_new_user)
  const { data, error } = await supabase.auth.signUp({ phone: loginPhone(profile.phone), password, options: { data: profile } });
  if (error) return authFail(error, reasons, "สมัครไม่สำเร็จ เบอร์นี้อาจมีบัญชีอยู่แล้ว");
  return data.session ? enter(form) : { error: confirmOn };
});

export async function signInWithGoogle(_: ActionState, form: FormData): Promise<ActionState> {
  // Supabase ไม่ยอมพากลับมาที่อยู่แบบตัวเลข เช่น http://192.168.1.10:3000 ที่ใช้ตอนทดสอบด้วยมือถือผ่าน Wi-Fi
  const origin = (await headers()).get("origin") ?? "";
  if (/\/\/(?!127\.)\d+(\.\d+){3}/.test(origin)) {
    return { error: "ที่อยู่ Wi-Fi นี้ใช้ Google ไม่ได้ ให้ใช้เบอร์โทรแทน (Google ใช้ได้ที่ localhost หรือเมื่อเว็บขึ้นออนไลน์แล้ว)" };
  }
  // ถ้ายังไม่ได้เปิด Google ใน Supabase ปลายทางจะเป็นหน้า error ภาษาอังกฤษ จึงเช็กก่อนพาไป
  const settings = await fetch(new URL("/auth/v1/settings", env.supabaseUrl), { headers: { apikey: env.supabaseKey }, cache: "no-store" })
    .then((r) => r.json()).catch(() => null);
  if (!settings?.external) return { error: "ติดต่อ Supabase ไม่ได้ ลองใหม่อีกครั้ง" };
  if (!settings.external.google) return { error: notReady("ยังไม่ได้เปิดการเข้าด้วย Google ใน Supabase") };

  const next = safeNext(form.get("next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback${next ? `?next=${next}` : ""}`,
      queryParams: { prompt: "select_account" }, // มือถือหรือคอมที่ใช้กันหลายคน ให้เลือกบัญชีทุกครั้ง
    },
  });
  return error ? authFail(error, reasons, "เข้าด้วย Google ไม่สำเร็จ ลองใหม่อีกครั้ง") : redirect(data.url);
}

// เข้าด้วย Google ครั้งแรก กรอกข้อมูลที่ Google ไม่มีให้
export const createProfile = action(profileSchema, async (d, form) => {
  const result = await rpc("create_profile", { p_full_name: d.full_name, p_phone: d.phone, p_role: d.role }, "");
  return result.error ? result : enter(form);
});

export async function signOut(form: FormData) {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  const next = safeNext(form.get("next"));
  redirect(next ? `/login?next=${next}` : "/login");
}
