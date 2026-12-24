import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types";

const LATEST = 13; // เลขไฟล์ล่าสุดใน supabase/migrations ตรงกับ schema_version() ในฐานข้อมูล
let done = false; // รันครบแล้วไม่ต้องถามซ้ำ

// เลขไฟล์ SQL ที่ยังไม่ได้รัน ว่าง = ครบแล้ว
export async function missingSql(profile: Profile) {
  if (done) return "";
  // ฐานข้อมูลที่ยังไม่ถึงไฟล์ 012 ไม่มีเลขให้ถาม ดูจากช่องในโปรไฟล์แทน
  const version = !("avatar" in profile) ? 8 : !("deleted_at" in profile) ? 10 : (await (await createClient()).rpc("schema_version")).data ?? 11;
  done = version >= LATEST;
  const files = Array.from({ length: LATEST - version }, (_, i) => String(version + 1 + i).padStart(3, "0"));
  return files.length > 1 ? `${files.slice(0, -1).join(", ")} และ ${files.at(-1)} ตามลำดับ` : files.join("");
}
