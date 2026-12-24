"use server";

import { z } from "zod";
import { action, authFail, done, loginPhone, newPassword, optional, optionalText, phone, saved, text } from "@/lib/action";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  full_name: text("ชื่อ"),
  phone,
  avatar: z.string().max(40000, "รูปใหญ่เกินไป").regex(/^(none|data:image\/jpeg;base64,[A-Za-z0-9+/=]+)$/, "รูปไม่ถูกต้อง").optional(),
  promptpay: optional(phone.refine((v) => v.length === 10, "เบอร์พร้อมเพย์ต้องเป็นเบอร์มือถือ 10 หลัก")),
  farm_name: optional(text("ชื่อสวน")),
  address: optionalText,
});

export const updateProfile = action(schema, async ({ avatar, promptpay, farm_name, address, ...name }, form) => {
  const profile = await requireRole();
  const row = {
    ...name,
    ...(avatar && { avatar: avatar === "none" ? null : avatar }),
    // ช่องที่ไม่มีในฟอร์มของบทบาทนั้นไม่ต้องแตะ
    ...(form.has("promptpay") && { promptpay }),
    ...(form.has("farm_name") && { farm_name, address }),
  };
  const supabase = await createClient();
  const res = await supabase.from("profiles").update(row).eq("id", profile.id);
  return res.error?.code === "23505" ? { error: "เบอร์โทรนี้มีคนใช้แล้ว" } : saved(res, "บันทึกแล้ว");
});

const passwordSchema = z
  .object({ current: z.string().optional(), password: newPassword, again: z.string() })
  .refine((d) => d.password === d.again, "รหัสผ่านใหม่สองช่องไม่ตรงกัน");

export const changePassword = action(passwordSchema, async ({ current, password }) => {
  const profile = await requireRole();
  const supabase = await createClient();

  // ตรวจรหัสเดิมก่อน กันคนอื่นหยิบมือถือที่เปิดค้างไว้ไปเปลี่ยนรหัส ยกเว้นคนที่เข้าด้วย Google และยังไม่เคยตั้งรหัส
  const { data: hasPassword } = await supabase.rpc("has_password");
  if (hasPassword !== false) {
    if (!current) return { error: "กรอกรหัสผ่านเดิม" };
    const email = (await supabase.auth.getClaims()).data?.claims.email;
    const { error } = await supabase.auth.signInWithPassword({ ...(email ? { email } : { phone: loginPhone(profile.phone) }), password: current });
    if (error) return authFail(error, { invalid_credentials: "รหัสผ่านเดิมไม่ถูกต้อง" }, "ตรวจรหัสผ่านเดิมไม่ได้ ลองใหม่อีกครั้ง");
  }
  const { error } = await supabase.auth.updateUser({ password });
  const reasons = { same_password: "รหัสผ่านใหม่ต้องไม่ซ้ำรหัสเดิม", weak_password: "รหัสผ่านใหม่เดาง่ายเกินไป" };
  return error ? authFail(error, reasons, "เปลี่ยนรหัสผ่านไม่ได้ ลองใหม่อีกครั้ง") : done("บันทึกรหัสผ่านแล้ว ครั้งหน้าใช้รหัสนี้");
});
