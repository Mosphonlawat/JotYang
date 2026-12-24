import "server-only";

// จำผลจาก API ภายนอกไว้ในหน่วยความจำของเซิร์ฟเวอร์
// ไม่ใช้แคชของ Next เพราะทุกครั้งที่กดบันทึก revalidatePath จะล้างแคชนั้นทั้งหมด แล้วต้องเรียก API ใหม่
const store = new Map<string, { until: number; value: Promise<unknown> }>();

export async function remember<T>(key: string, load: () => Promise<T>, ttlMs: (value: T) => number): Promise<T> {
  const hit = store.get(key);
  if (hit && hit.until > Date.now()) return hit.value as Promise<T>;
  if (store.size > 200) store.clear();
  const value = load();
  store.set(key, { until: Date.now() + 10_000, value }); // คำขอที่มาพร้อมกันรอผลเดียวกัน
  const result = await value;
  store.set(key, { until: Date.now() + ttlMs(result), value });
  return result;
}
