import { skipReasonLabel } from "@/config/labels";
import { thaiDate } from "@/lib/format";
import type { TappingLog } from "@/types";
import { cycleText } from "./cycle";

const recorded = { done: "กรีดแล้ว", skipped: "งดกรีด" } as Record<string, string | undefined>;

// ต่อท้ายชื่อคน เช่น "สมชาย" + "จดว่ากรีดแล้ว"
export function logText({ kind, old_value: old, new_value: now, detail }: Pick<TappingLog, "kind" | "old_value" | "new_value" | "detail">) {
  if (kind === "acid") return `${now === "yes" ? "จดว่าหยอดกรดแล้ว" : "แก้เป็นยังไม่หยอดกรด"}${detail?.days ? ` ${detail.days} วัน` : ""}`;
  if (kind === "crew") return now === "in" ? `ใส่ชื่อ ${detail?.name}` : `เอาชื่อ ${detail?.name} ออก`;
  if (kind === "note") return now ? `เขียนหมายเหตุ "${now}"` : "ลบหมายเหตุ";
  if (kind === "cycle") return now ? `ตั้งรอบ${cycleText({ tap: detail?.tap ?? 1, rest: detail?.rest ?? 0 })} เริ่ม ${thaiDate(detail?.start ?? now)}` : "หยุดรอบกรีด";

  const before = recorded[old ?? ""], after = recorded[now ?? ""];
  if (!after) return before ? `ยกเลิกที่จดว่า${before}` : now === "planned" ? "เพิ่มวันกรีดในตาราง" : "เอาวันกรีดออกจากตาราง";
  const why = [detail?.reason && `(${skipReasonLabel[detail.reason]})`, detail?.shifted && "และเลื่อนรอบ"].filter(Boolean).join(" ");
  return `${before && before !== after ? "แก้เป็น" : "จดว่า"}${after}${why && ` ${why}`}`;
}
