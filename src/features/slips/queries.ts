import "server-only";
import { allRows, PAGE_SIZE, photoUrls, rows } from "@/lib/query";
import type { InPayroll, WeighSlip } from "@/types";

const columns = "*, plot:plots(name), payroll:payrolls(status), agreement:agreements(status, tapper:profiles!agreements_tapper_id_fkey(full_name))";

export const getSlips = async (from: string, to: string) => withPhotos(await rows<WeighSlip[]>((db) =>
  db.from("weigh_slips").select(columns).gte("sold_on", from).lte("sold_on", to)
    .order("sold_on", { ascending: false }).order("created_at", { ascending: false })));

export const getPendingSlips = () => rows<WeighSlip[]>((db) => db.from("weigh_slips").select(columns).eq("status", "pending").order("sold_on"));

async function withPhotos(slips: WeighSlip[]) {
  const urls = await photoUrls("slips", slips.flatMap((s) => s.photo_path ?? []));
  return slips.map((s) => ({ ...s, photo_url: urls.get(s.photo_path) }));
}

export type SlipWithPhoto = Awaited<ReturnType<typeof getSlips>>[number];

// ยอดขายยางที่ยืนยันแล้ว สำหรับรวมยอดในหน้าต่าง ๆ (คนกรีดเห็นเฉพาะใบของตัวเอง)
export type Sale = InPayroll & Pick<WeighSlip, "id" | "plot_id" | "sold_on" | "product" | "net_kg" | "billable_kg" | "price_per_kg" | "total_amount" | "tapper_amount" | "plot">;
export const getSales = (from: string, to: string) => allRows<Sale>((db, at) =>
  db.from("weigh_slips")
    .select("id, plot_id, sold_on, product, net_kg, billable_kg, price_per_kg, total_amount, tapper_amount, payroll_id, plot:plots(name), payroll:payrolls(status)", { count: "exact" })
    .eq("status", "confirmed").gte("sold_on", from).lte("sold_on", to)
    .order("sold_on", { ascending: false }).order("created_at", { ascending: false }).order("id").range(at, at + PAGE_SIZE - 1));
