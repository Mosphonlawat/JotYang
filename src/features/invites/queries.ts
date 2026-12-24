import "server-only";
import { rows } from "@/lib/query";
import type { Invite, InvitePreview } from "@/types";

// เฉพาะโค้ดที่ยังใช้ได้ ไม่ระบุแปลง = ทุกแปลงของเจ้าของ
export const getOpenInvites = (plotId?: string) => rows<Invite[]>((db) => {
  const query = db.from("invites").select("*, plot:plots(name)").is("agreement_id", null)
    .gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false });
  return plotId ? query.eq("plot_id", plotId) : query;
});

export const previewInvite = async (code: string) => (await rows<InvitePreview[]>((db) => db.rpc("preview_invite", { p_code: code })))[0] ?? null;
