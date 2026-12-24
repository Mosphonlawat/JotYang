import "server-only";
import { monthInfo } from "@/lib/format";
import { allRows, PAGE_SIZE, rows } from "@/lib/query";
import type { AuditEntry, Profile, UserActivity } from "@/types";

type Overview = { owners: number; tappers: number; suspended: number; plots: number; area_rai: number; slips: number };

export const getOverview = async () => (await rows<Overview[]>((db) => db.rpc("admin_overview")))[0];

// บัญชีที่ลบแล้วแต่ยังมีชื่ออยู่ในงานของสวน deleted_at จะมีค่า (ไม่มีช่องนี้เลย = ยังไม่ได้รันไฟล์ SQL 011)
export const getUsers = () => rows<Profile[]>((db) => db.from("profiles").select("*").order("created_at", { ascending: false }));

export const getUserActivity = () => rows<UserActivity[]>((db) => db.rpc("admin_users"));

export const getLastBackup = () => rows<{ created_at: string } | null>((db) =>
  db.from("audit_log").select("created_at").eq("action", "backup").order("id", { ascending: false }).limit(1).maybeSingle());

export const HISTORY_LIMIT = 500;
export const getHistory = (month: string, action?: string) => rows<AuditEntry[]>((db) => {
  const query = db.from("audit_log").select("*").gte("created_at", `${month}-01T00:00:00+07:00`).lt("created_at", `${monthInfo(month).next}-01T00:00:00+07:00`);
  return (action ? query.in("action", action === "update" ? ["update", "password"] : [action]) : query).order("id", { ascending: false }).limit(HISTORY_LIMIT);
});

// ไฟล์รูปทั้งหมดของแปลงเหล่านี้ แยกตามที่เก็บ
export async function farmPhotos(plotIds: string[]) {
  const all = <T>(table: string, columns: string, plot = "plot_id") => allRows<T>((db, from) =>
    db.from(table).select(columns, { count: "exact" }).in(plot, plotIds).order("id").range(from, from + PAGE_SIZE - 1));
  if (!plotIds.length) return {};
  const [slips, logs, payrolls] = await Promise.all([
    all<{ photo_path: string | null }>("weigh_slips", "photo_path"),
    all<{ photo_paths: string[] }>("fertilizer_logs", "photo_paths"),
    all<{ photo_paths?: string[] }>("payrolls", "*, agreement:agreements!inner(plot_id)", "agreement.plot_id"),
  ]);
  return { slips: slips.flatMap((s) => s.photo_path ?? []), fertilizer: logs.flatMap((l) => l.photo_paths), payroll: payrolls.flatMap((p) => p.photo_paths ?? []) };
}
