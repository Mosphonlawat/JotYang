import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Income } from "@/types";

// รายรับอื่นนอกจากขายยาง (ยอดขายยางอยู่ในใบเสร็จ)
export async function getIncomes(from: string, to: string): Promise<Income[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("incomes").select("*, plot:plots(name)")
    .gte("received_on", from).lte("received_on", to).order("received_on", { ascending: false }).order("created_at", { ascending: false });
  // ยังไม่ได้รันไฟล์ SQL 009 ให้เปิดหน้าดูรายจ่ายได้ตามปกติ
  if (error && ["PGRST200", "PGRST205", "42P01"].includes(error.code)) return [];
  if (error) throw new Error(error.message);
  return data as Income[];
}
