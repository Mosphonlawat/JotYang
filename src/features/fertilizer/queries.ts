import "server-only";
import { addDays, today } from "@/lib/format";
import { rows, withPhotos } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import type { FertilizerLog, Plot } from "@/types";

export const getFertilizerLogs = async (year: number) => withPhotos("fertilizer", await rows<FertilizerLog[]>((db) =>
  db.from("fertilizer_logs").select("*, plot:plots(name, tree_count), creator:profiles(full_name), expense:expenses(amount)")
    .gte("applied_on", `${year}-01-01`).lte("applied_on", `${year}-12-31`)
    .order("applied_on", { ascending: false }).order("created_at", { ascending: false })));
export type LogWithPhotos = Awaited<ReturnType<typeof getFertilizerLogs>>[number];

export type DueFertilizer = { plot_id: string; plot_name: string; formula: string; next_due_on: string };

// แปลงที่ถึงรอบใส่ปุ๋ยใน 14 วันนี้ หรือเลยมาแล้ว ดูจากการใส่ครั้งล่าสุดของแต่ละแปลง
// ส่ง plots มาตั้งแต่ยังโหลดไม่เสร็จ (Promise) ได้ จะได้ดึงไปพร้อมกัน
export async function getDueFertilizer(plots: Plot[] | Promise<Plot[]>): Promise<DueFertilizer[]> {
  const supabase = await createClient();
  const [{ data, error }, mine] = await Promise.all([
    supabase.from("fertilizer_logs").select("plot_id, formula, next_due_on")
      .order("applied_on", { ascending: false }).order("created_at", { ascending: false }).limit(500),
    plots,
  ]);
  if (error) {
    // ใช้ในหน้าหลัก การเตือนพลาดได้ แต่หน้าหลักต้องเปิดได้เสมอ
    console.error("อ่านรอบใส่ปุ๋ยไม่ได้:", error.message);
    return [];
  }
  const limit = addDays(today(), 14);
  return mine.flatMap((p) => {
    const last = data.find((l) => l.plot_id === p.id);
    return last?.next_due_on && last.next_due_on <= limit
      ? [{ plot_id: p.id, plot_name: p.name, formula: last.formula, next_due_on: last.next_due_on }] : [];
  });
}
