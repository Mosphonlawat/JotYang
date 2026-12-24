import type { ActionState } from "@/lib/action";

// จัดการรูปในเบราว์เซอร์ก่อนส่ง ประหยัดพื้นที่ฟรี 1 GB และเน็ตในสวน
export type Photo = { url: string; path?: string; blob?: Blob }; // path = บันทึกไว้แล้ว, blob = รูปใหม่ที่ยังไม่ได้ส่ง
export type Bucket = "slips" | "fertilizer" | "payroll"; // ใบเสร็จ ใส่ปุ๋ย สลิปโอนเงิน

async function draw(file: File, plan: (img: ImageBitmap) => { width: number; height: number; x: number; y: number; w: number; h: number }) {
  const img = await createImageBitmap(file);
  const { width, height, x, y, w, h } = plan(img);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // รูป PNG ที่พื้นโปร่งใส ถ้าไม่รองพื้นขาวจะกลายเป็นสีดำ
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, x, y, w, h, 0, 0, width, height);
  return canvas;
}

// ด้านยาวไม่เกิน 1600px
export async function shrinkPhoto(file: File): Promise<Blob> {
  const canvas = await draw(file, ({ width: w, height: h }) => {
    const scale = Math.min(1, 1600 / Math.max(w, h));
    return { width: Math.round(w * scale), height: Math.round(h * scale), x: 0, y: 0, w, h };
  });
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("toBlob"))), "image/jpeg", 0.75));
}

// รูปโปรไฟล์: ตัดตรงกลางเป็นสี่เหลี่ยมจัตุรัส 160px เก็บเป็นข้อความในตาราง profiles
export async function squarePhoto(file: File): Promise<string> {
  const canvas = await draw(file, ({ width, height }) => {
    const side = Math.min(width, height);
    return { width: 160, height: 160, x: (width - side) / 2, y: (height - side) / 2, w: side, h: side };
  });
  return canvas.toDataURL("image/jpeg", 0.8);
}

// crypto.randomUUID ใช้ไม่ได้เมื่อเปิดเว็บผ่าน http ในวง Wi-Fi
const randomName = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

// โหลดตัวเชื่อม Supabase (ราว 70 KB) เฉพาะตอนส่งรูปจริง หน้าที่มีฟอร์มจะได้เปิดเร็ว
const storage = async (bucket: Bucket) => (await import("@/lib/supabase/client")).createClient().storage.from(bucket);

// เก็บเป็น <รหัสแปลง>/<ชื่อสุ่ม>.jpg คืนที่อยู่ไฟล์ หรือ null ถ้าส่งไม่สำเร็จ
async function uploadPhoto(bucket: Bucket, plotId: string, photo: Blob) {
  const path = `${plotId}/${randomName()}.jpg`;
  const sent = await storage(bucket).then((s) => s.upload(path, photo, { contentType: "image/jpeg" })).catch(() => null);
  return sent && !sent.error ? path : null;
}

// ส่งเฉพาะรูปใหม่แล้วบันทึกรายการ (paths คั่นด้วยจุลภาค) ถ้าบันทึกไม่ได้ให้ลบที่ส่งไปแล้ว จะได้ไม่เหลือไฟล์ที่ไม่มีใครใช้
export async function savePhotos(bucket: Bucket, plotId: string, photos: Omit<Photo, "url">[], save: (paths: string) => Promise<ActionState>): Promise<ActionState> {
  const paths = await Promise.all(photos.map((p) => p.path ?? uploadPhoto(bucket, plotId, p.blob!)));
  const sent = paths.filter((path, i) => path && !photos[i].path) as string[];
  const result = paths.every(Boolean) ? await save(paths.join(",")) : { error: "อัปโหลดรูปไม่สำเร็จ เช็กอินเทอร์เน็ตแล้วลองใหม่" };
  if (result.error && sent.length) await (await storage(bucket)).remove(sent);
  return result;
}
