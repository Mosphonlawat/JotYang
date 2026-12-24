import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Bucket } from "@/lib/photo";
import { createClient } from "@/lib/supabase/server";

export type ActionState = { ok?: string; error?: string };

type DbError = { code?: string; message: string };

// แปลง error จากฐานข้อมูลเป็นข้อความที่ผู้ใช้อ่านรู้เรื่อง
export function dbFail(error: DbError): ActionState {
  // ข้อความภาษาไทยจากฟังก์ชัน SQL ในนั้นยังใช้คำเดิมว่า "ใบชั่ง"
  if (error.code === "P0001") return { error: error.message.replaceAll("ใบชั่ง", "ใบเสร็จ") };
  if (error.code === "23503") return { error: "ลบไม่ได้ เพราะมีข้อมูลอื่นใช้รายการนี้อยู่" };
  if (error.code === "23505") return { error: "มีข้อมูลนี้อยู่แล้ว" };
  if (error.code === "42501") return { error: "ไม่มีสิทธิ์ทำรายการนี้" };
  // หาตาราง คอลัมน์ หรือฟังก์ชันไม่เจอ = โค้ดใหม่กว่าฐานข้อมูล
  if (["PGRST202", "PGRST204", "PGRST205", "42P01", "42703"].includes(error.code ?? "")) {
    return { error: "ฐานข้อมูลยังไม่อัปเดต รันไฟล์ SQL ล่าสุดในโฟลเดอร์ supabase/migrations ก่อน" };
  }
  console.error(error);
  return { error: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง" };
}

// error จากระบบล็อกอิน: รหัสที่รู้จักบอกสาเหตุ นอกนั้นลง log แล้วบอกข้อความรวม
export function authFail(error: { code?: string }, reasons: Record<string, string | undefined>, other: string): ActionState {
  const reason = reasons[error.code ?? ""];
  if (!reason) console.error(error);
  return { error: reason ?? other };
}

export function done(message: string): ActionState {
  revalidatePath("/", "layout");
  return { ok: message };
}

// ทำไม่ได้ก็โหลดข้อมูลใหม่ด้วย เพราะมักเป็นรายการที่เปลี่ยนไปแล้วโดยหน้านี้ยังไม่รู้ เช่นครั้งก่อนเน็ตหลุดแต่บันทึกเข้าแล้ว
export function saved(res: { error: DbError | null }, message: string) {
  const ok = done(message);
  return res.error ? dbFail(res.error) : ok;
}

// ตรวจฟอร์มตาม schema ผ่านแล้วจึงทำงานต่อ ไม่ผ่านบอกช่องแรกที่ผิด
export const action = <T extends z.ZodType>(schema: T, run: (data: z.infer<T>, form: FormData) => Promise<ActionState>) =>
  async (_: ActionState, form: FormData): Promise<ActionState> => {
    const result = schema.safeParse(Object.fromEntries(form));
    return result.success ? run(result.data, form) : { error: result.error.issues[0].message };
  };

// เรียกฟังก์ชันในฐานข้อมูล สิทธิ์ตรวจในฟังก์ชันนั้น
export async function rpc(name: string, args: object, message: string) {
  const supabase = await createClient();
  return saved(await supabase.rpc(name, args), message);
}

// บันทึกหนึ่งรายการ ไม่มี id = เพิ่มใหม่
export async function saveRow(table: string, { id, ...row }: { id: string | null }, what: string, blocked = "ไม่พบรายการนี้ อาจถูกลบไปแล้ว") {
  const supabase = await createClient();
  if (!id) return saved(await supabase.from(table).insert(row), `บันทึก${what}แล้ว`);
  const res = await supabase.from(table).update(row).eq("id", id).select("id");
  // รายการที่ถูกลบไปแล้วหรือไม่มีสิทธิ์จะไม่มี error แค่ไม่มีแถวไหนเปลี่ยน
  return res.data?.length === 0 ? { error: blocked } : saved(res, `แก้${what}แล้ว`);
}

export async function deleteRow(table: string, form: FormData) {
  const supabase = await createClient();
  return saved(await supabase.from(table).delete().eq("id", String(form.get("id"))), "ลบแล้ว");
}

// บันทึกหรือลบรายการที่มี photo_paths แล้วลบไฟล์ที่ไม่ใช้แล้ว keep = รูปที่ยังใช้อยู่
export async function tidyPhotos(bucket: Bucket, table: string, id: unknown, keep: string[], save: () => Promise<ActionState>) {
  const supabase = await createClient();
  const before: string[] = id ? (await supabase.from(table).select("*").eq("id", String(id)).maybeSingle()).data?.photo_paths ?? [] : [];
  const result = await save();
  const dropped = before.filter((path) => !keep.includes(path));
  if (!result.error && dropped.length) await supabase.storage.from(bucket).remove(dropped);
  return result;
}

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
// ช่องที่ไม่บังคับ เว้นว่างไว้ = ค่าว่างในฐานข้อมูล
export const optional = <T extends z.ZodType>(schema: T) => z.preprocess((v) => blank(v) ?? null, schema.nullable());

export const text = (label: string, max = 120) =>
  z.preprocess(blank, z.string({ error: `กรอก${label}` }).trim().max(max, `${label}ยาวเกินไป`));
export const optionalText = optional(z.string().trim().max(500, "ข้อความยาวเกินไป"));
export const positive = (label: string) =>
  z.preprocess(blank, z.coerce.number({ error: `กรอก${label}เป็นตัวเลข` }).positive(`${label}ต้องมากกว่า 0`));
export const date = (label: string) => z.preprocess(blank, z.iso.date({ error: `เลือก${label}` }));
export const id = (label: string) => z.preprocess(blank, z.uuid({ error: `เลือก${label}` }));
export const optionalId = optional(z.uuid({ error: "ข้อมูลไม่ถูกต้อง" }));
export const photoPaths = z.string().transform((v) => v.split(",").filter(Boolean)); // ที่อยู่ไฟล์คั่นด้วยจุลภาค
// เบราว์เซอร์อาจเติมเบอร์ให้แบบ +66 81 234 5678 จึงแปลงกลับเป็น 0812345678
export const phone = z.preprocess(
  (v) => (typeof v === "string" ? v.replace(/\D/g, "").replace(/^66(?=\d{8,9}$)/, "0") : v),
  z.string({ error: "กรอกเบอร์โทร" }).regex(/^0\d{8,9}$/, "เบอร์โทรไม่ถูกต้อง"),
);
// เบอร์แบบที่ Supabase ใช้เข้าสู่ระบบ
export const loginPhone = (phone: string) => `+66${phone.slice(1)}`;
export const newPassword = z.string().min(8, "รหัสผ่านต้องยาวอย่างน้อย 8 ตัว").max(72, "รหัสผ่านยาวเกินไป");

// ค่าจาก WorkSelect: "plotId" (เจ้าของกรีดเอง) หรือ "plotId:agreementId"
export const work = z
  .string({ error: "เลือกแปลง" })
  .transform((v) => v.split(":"))
  .pipe(z.array(z.uuid("เลือกแปลง")).min(1).max(2))
  .transform(([plot_id, agreement_id]) => ({ plot_id, agreement_id: agreement_id ?? null }));
