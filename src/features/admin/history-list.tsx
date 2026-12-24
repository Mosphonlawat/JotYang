import { baht, num, thaiDate, whenText } from "@/lib/format";
import type { AuditEntry } from "@/types";
import { tables, type Field } from "./tables";

// ใบค่าจ้างที่สถานะเปลี่ยน = ยกเลิกการจ่าย ถ้าเปลี่ยนแค่สลิป = แก้
const verbs: Record<string, string> = { "payrolls status": "ยกเลิกการจ่าย", "payrolls delete": "ยกเลิก", "tapping_days delete": "ยกเลิกที่จดไว้", "profiles password": "ตั้งรหัสผ่านใหม่ให้" };

function show(field: Field, value: unknown) {
  if (value === null || value === undefined || value === "") return "ว่าง";
  if (field.labels) return field.labels[String(value)] ?? String(value);
  if (field.type === "money") return baht(Number(value));
  if (field.type === "number") return num(Number(value));
  if (field.type === "date") return thaiDate(String(value));
  return field.type === "time" ? whenText(String(value)) : String(value);
}

// ใครแก้หรือลบอะไร ค่าเดิมเป็นเท่าไร
export function HistoryList({ entries }: { entries: AuditEntry[] }) {
  return (
    <ul className="divide-y divide-line">
      {entries.map((e) => {
        const table = tables[e.kind], before = e.before ?? {}, after = e.after ?? {};
        const title = table?.title.flatMap((key) => table.fields.filter((f) => f.key === key && before[key])).map((f) => show(f, before[f.key])).join(" · ");
        const had = (key: string) => String(before[key] ?? "") !== "", has = (key: string) => String(after[key] ?? "") !== "";
        // แก้ไข = เฉพาะช่องที่เปลี่ยน / ลบ = ทุกช่องที่เคยมีข้อมูล
        const fields = table?.fields.filter((f) => (e.action === "update" ? f.key in after : had(f.key) && !table.title.includes(f.key))) ?? [];
        return (
          <li key={e.id} className="py-3.5">
            <p className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="min-w-0 wrap-anywhere">
                <strong>{e.actor_name}</strong>{" "}
                {e.action === "backup" ? "ดาวน์โหลดข้อมูลสำรอง" : (
                  <><span className={e.action === "delete" ? "font-semibold text-bad" : ""}>{verbs[`${e.kind} ${"status" in after ? "status" : e.action}`] ?? (e.action === "delete" ? "ลบ" : "แก้")}{table?.name ?? e.kind}</span> {title}</>
                )}
              </span>
              <span className="text-sm text-muted">{whenText(e.created_at)}</span>
            </p>
            {fields.length > 0 && (
              <ul className="mt-1 flex flex-wrap gap-x-5 text-sm wrap-anywhere text-muted">
                {fields.map((f) => (
                  <li key={f.key}>
                    {f.head}{" "}
                    {f.key.startsWith("photo") ? (e.action === "delete" ? "มีรูป" : !had(f.key) ? "เพิ่มรูป" : has(f.key) ? "เปลี่ยนรูป" : "เอารูปออก") : (
                      <span className="text-ink">{show(f, before[f.key])}{e.action === "update" && <> → <strong>{show(f, after[f.key])}</strong></>}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
