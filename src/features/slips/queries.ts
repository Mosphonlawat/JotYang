import "server-only";
import { photoUrls, rows } from "@/lib/query";
import type { WeighSlip } from "@/types";

const columns = "*, plot:plots(name), payroll:payrolls(status), agreement:agreements(status, tapper:profiles!agreements_tapper_id_fkey(full_name))";

export const getSlips = async (from: string, to: string) => withPhotos(await rows<WeighSlip[]>((db) =>
  db.from("weigh_slips").select(columns).gte("sold_on", from).lte("sold_on", to)
    .order("sold_on", { ascending: false }).order("created_at", { ascending: false })));

export const getRecentSlips = async (limit: number) => withPhotos(await rows<WeighSlip[]>((db) =>
  db.from("weigh_slips").select(columns)
    .order("sold_on", { ascending: false }).order("created_at", { ascending: false }).limit(limit)));

export const getPendingSlips = () => rows<WeighSlip[]>((db) => db.from("weigh_slips").select(columns).eq("status", "pending").order("sold_on"));

async function withPhotos(slips: WeighSlip[]) {
  const urls = await photoUrls("slips", slips.flatMap((s) => s.photo_path ?? []));
  return slips.map((s) => ({ ...s, photo_url: urls.get(s.photo_path) }));
}

export type SlipWithPhoto = Awaited<ReturnType<typeof getSlips>>[number];

// ยอดขายยางที่ยืนยันแล้ว สำหรับหน้ารายรับรายจ่าย
export type Sale = Pick<WeighSlip, "id" | "sold_on" | "product" | "net_kg" | "total_amount" | "plot">;
export const getSales = (from: string, to: string) => rows<Sale[]>((db) =>
  db.from("weigh_slips").select("id, sold_on, product, net_kg, total_amount, plot:plots(name)").eq("status", "confirmed")
    .gte("sold_on", from).lte("sold_on", to).order("sold_on", { ascending: false }).order("created_at", { ascending: false }));
