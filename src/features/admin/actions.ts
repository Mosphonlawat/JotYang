"use server";

import { z } from "zod";
import { action, id, newPassword, rpc, saved, text, type ActionState } from "@/lib/action";
import { createClient } from "@/lib/supabase/server";
import { hasFarmData } from "./has-farm-data";
import { farmPhotos, getUserActivity } from "./queries";

export const setUserStatus = async (_: ActionState, form: FormData) =>
  rpc("admin_set_status", { p_user: form.get("id"), p_status: form.get("status") }, "บันทึกแล้ว");

// ลืมรหัสผ่าน: ตั้งรหัสใหม่ให้ แล้วบอกเจ้าตัว
export const setUserPassword = action(z.object({ id: id("ผู้ใช้"), password: newPassword }), async (d) =>
  rpc("admin_set_password", { p_user: d.id, p_password: d.password }, `ตั้งรหัสใหม่แล้ว บอกรหัส ${d.password} ให้เจ้าของบัญชี`));

// คนกรีด: งานเก่ายังอยู่ในสวน / เจ้าของสวน: ข้อมูลทั้งสวนถูกลบด้วย จึงต้องพิมพ์ชื่อยืนยัน
export async function deleteUser(_: ActionState, form: FormData): Promise<ActionState> {
  const user = String(form.get("id"));
  const supabase = await createClient();
  const [{ data: profile }, { data: plots }, activity] = await Promise.all([
    supabase.from("profiles").select("full_name, role").eq("id", user).maybeSingle(),
    supabase.from("plots").select("id").eq("owner_id", user),
    getUserActivity(),
  ]);
  if (hasFarmData(profile?.role, activity.find((a) => a.id === user)) && String(form.get("typed") ?? "").trim() !== profile?.full_name) {
    return { error: "ชื่อที่พิมพ์ไม่ตรง ยังไม่ได้ลบอะไร" };
  }

  const photos = await farmPhotos((plots ?? []).map((p) => p.id)); // ต้องจดรายชื่อรูปไว้ก่อน ลบข้อมูลแล้วจะหาไม่เจอ
  const result = await rpc("admin_delete_user", { p_user: user }, "ลบบัญชีแล้ว");
  if (result.ok) {
    for (const [bucket, paths] of Object.entries(photos)) {
      for (let i = 0; i < paths.length; i += 500) {
        const { error } = await supabase.storage.from(bucket).remove(paths.slice(i, i + 500));
        if (error) console.error("ลบรูปที่ค้างไม่ได้:", error.message); // ไม่มีใครเปิดได้แล้ว แค่กินที่
      }
    }
  }
  return result;
}

export const createCategory = action(z.object({ name: text("ชื่อหมวด", 80) }), async (row) => {
  const supabase = await createClient();
  return saved(await supabase.from("expense_categories").insert(row), "เพิ่มหมวดแล้ว");
});

// ไม่ลบหมวด เพราะรายจ่ายเก่ายังอ้างอยู่ ใช้การซ่อนแทน
export async function toggleCategory(_: ActionState, form: FormData) {
  const supabase = await createClient();
  return saved(await supabase.from("expense_categories").update({ is_active: form.get("active") === "yes" }).eq("id", String(form.get("id"))), "บันทึกแล้ว");
}
