import "server-only";
import { rows } from "@/lib/query";
import type { Agreement } from "@/types";

export const agreementColumns =
  "*, plot:plots(name, area_rai), tapper:profiles!agreements_tapper_id_fkey(full_name, phone), owner:profiles!agreements_owner_id_fkey(full_name, phone)";

export const getAgreements = (plotId?: string) => rows<Agreement[]>((db) => {
  const query = db.from("agreements").select(agreementColumns).order("created_at", { ascending: false });
  return plotId ? query.eq("plot_id", plotId) : query;
});
