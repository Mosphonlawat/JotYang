import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Role } from "@/types";

export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return null;
  const { data, error } = await supabase.from("profiles").select("*").eq("id", auth.claims.sub).maybeSingle();
  if (error) throw new Error(`อ่านโปรไฟล์ไม่ได้: ${error.message}`);
  return data;
});

// เรียกทุกหน้าที่ต้องล็อกอิน ถ้าบทบาทไม่ตรงจะพากลับหน้าของตัวเอง
export async function requireRole(...roles: Role[]): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect("/welcome"); // เพิ่งเข้าด้วย Google ครั้งแรก ยังไม่ได้กรอกเบอร์และบทบาท
  if (profile.status === "suspended") redirect("/suspended");
  if (roles.length && !roles.includes(profile.role)) redirect(`/${profile.role}`);
  return profile;
}
