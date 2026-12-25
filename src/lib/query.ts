import "server-only";
import { getUserId } from "@/lib/auth";
import { remember } from "@/lib/memo";
import type { Bucket } from "@/lib/photo";
import { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;
type Result = { data: unknown; error: { message: string } | null };

// ดึงข้อมูลจาก Supabase ถ้าพลาดให้ขึ้นหน้า error แทนการแสดงข้อมูลว่างเปล่า
export async function rows<T>(query: (db: Db) => PromiseLike<Result>): Promise<T> {
  const { data, error } = await query(await createClient());
  if (error) throw new Error(error.message);
  return data as T;
}

export const PAGE_SIZE = 1000;

// Supabase ส่งกลับครั้งละไม่เกิน 1,000 แถว รายงานทั้งปีต้องดึงต่อจนครบ ไม่อย่างนั้นยอดจะขาดโดยไม่มีใครรู้
// query ต้องใช้ { count: "exact" }, เรียงลำดับแน่นอน และ .range(from, from + PAGE_SIZE - 1)
export async function allRows<T>(page: (db: Db, from: number) => PromiseLike<Result & { count: number | null }>): Promise<T[]> {
  const db = await createClient();
  const all: T[] = [];
  for (;;) {
    const { data, error, count } = await page(db, all.length);
    if (error) throw new Error(error.message);
    const batch = data as T[];
    all.push(...batch);
    if (!batch.length || all.length >= (count ?? 0)) return all;
  }
}

// รูปเป็นไฟล์ส่วนตัว ต้องขอลิงก์ชั่วคราว (2 ชั่วโมง) จำไว้ให้คนเดิมใช้ซ้ำ 1 ชั่วโมง หน้าไม่ต้องรอขอใหม่ และมือถือไม่ต้องโหลดรูปเดิมซ้ำ
export async function photoUrls(bucket: Bucket, paths: string[]) {
  if (!paths.length) return new Map<string | null, string | null>();
  return remember(`${await getUserId()} ${bucket} ${paths}`, async () => {
    const { data } = await (await createClient()).storage.from(bucket).createSignedUrls(paths, 7200);
    return new Map(data?.map((d) => [d.path, d.signedUrl]));
  }, (urls) => (urls.size && [...urls.values()].every(Boolean) ? 3_600_000 : 0));
}

// รายการที่แนบได้หลายรูป (ไม่มี photo_paths เลย = ยังไม่ได้รันไฟล์ SQL ที่เพิ่มช่องนี้)
export async function withPhotos<T extends { photo_paths?: string[] }>(bucket: Bucket, list: T[]) {
  const urls = await photoUrls(bucket, list.flatMap((item) => item.photo_paths ?? []));
  return list.map((item) => ({ ...item, photos: (item.photo_paths ?? []).map((path) => ({ path, url: urls.get(path) ?? "" })) }));
}

export type Search = { searchParams: Promise<Record<string, string | undefined>> };
