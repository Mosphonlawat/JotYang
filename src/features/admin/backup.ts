import "server-only";
import { today, whenText } from "@/lib/format";
import { allRows, PAGE_SIZE } from "@/lib/query";
import { toXlsx, type Sheet } from "@/lib/xlsx";
import { tables, type Field } from "./tables";

type Row = Record<string, unknown>;

// ตารางที่ไม่มีหน้าของตัวเอง ใส่ไว้ให้ข้อมูลครบ
const extra: Record<string, string> = { tapping_workers: "คนกรีดแต่ละวัน", payroll_advances: "การหักเงินเบิก", expense_categories: "หมวดรายจ่าย", audit_log: "ประวัติแก้ไข" };
const orderBy: Record<string, string[]> = { tapping_workers: ["day_id", "agreement_id"], payroll_advances: ["payroll_id", "advance_id"], expense_categories: ["name"], audit_log: ["id"] };

const getTable = (name: string) => allRows<Row>((db, from) => {
  const first = tables[name]?.fields[0]; // เรียงตามวันที่ของรายการ ตารางที่ไม่มีวันที่เรียงตามวันที่สร้าง
  const order = orderBy[name] ?? [first?.type === "date" ? first.key : "created_at", "id"];
  return order.reduce((query, key) => query.order(key), db.from(name).select("*", { count: "exact" })).range(from, from + PAGE_SIZE - 1);
});

const shown = (row: Row, { key, labels }: Field) => (labels ? labels[String(row[key])] : Array.isArray(row[key]) ? row[key].join("\n") : row[key]);

// ข้อมูลทุกสวนเป็นไฟล์ Excel แผ่นละตาราง ซ้ายเป็นช่องที่อ่านง่าย ขวาเป็นข้อมูลดิบทุกช่องเผื่อต้องกู้คืน
export async function createBackup() {
  const names = [...Object.keys(tables), ...Object.keys(extra)];
  const data = Object.fromEntries(await Promise.all(names.map(async (name) => [name, await getTable(name)] as const)));
  const byId = (name: string) => new Map(data[name].map((row) => [row.id, row]));
  const plots = byId("plots"), people = byId("profiles"), agreements = byId("agreements"), categories = byId("expense_categories");

  const person = (id: unknown) => people.get(id)?.full_name;
  const tapperOf = (id: unknown) => person(agreements.get(id)?.tapper_id);
  const crew = new Map<unknown, unknown[]>(); // ใครกรีดบ้างในแต่ละวัน
  for (const w of data.tapping_workers) crew.set(w.day_id, [...(crew.get(w.day_id) ?? []), tapperOf(w.agreement_id)]);
  const readable = (row: Row): Row => ({
    ...row,
    plot: plots.get(row.plot_id ?? agreements.get(row.agreement_id)?.plot_id)?.name,
    tapper: person(row.tapper_id) ?? tapperOf(row.agreement_id) ?? crew.get(row.id)?.join(", "),
    category: categories.get(row.category_id)?.name,
    owner: person(row.owner_id), creator: person(row.created_by), recorder: person(row.recorded_by),
  });

  const sheets = names.map((name): Sheet => {
    const fields = tables[name]?.fields ?? [], list = data[name].map(readable);
    const known = new Set(["avatar", ...fields.filter((f) => !f.labels).map((f) => f.key)]); // รูปโปรไฟล์ยาวเกินช่องของ Excel
    const raw = Object.keys(data[name][0] ?? {}).filter((key) => !known.has(key));
    return {
      name: tables[name]?.name ?? extra[name],
      columns: [...fields.map(({ head, type }) => ({ head, type })), ...raw.map((key) => ({ head: key, type: "text" as const, width: 14 }))],
      rows: list.map((row) => [...fields.map((f) => shown(row, f)), ...raw.map((key) => (row[key] !== null && typeof row[key] === "object" ? JSON.stringify(row[key]) : row[key]))]),
    };
  }).filter((s) => s.columns.length); // ตารางที่ยังว่างและไม่มีหัวตาราง ถ้าใส่ไปแล้ว Excel จะบอกว่าไฟล์เสีย
  const about: Sheet = {
    name: "อ่านก่อน",
    columns: [{ head: "เรื่อง", type: "text", width: 34 }, { head: "รายละเอียด", type: "text", width: 60 }],
    rows: [
      ["ข้อมูลสำรองของ JotYang", `ดาวน์โหลดวันที่ ${today()} เวลา ${whenText(new Date().toISOString())}`],
      ["ไม่อยู่ในไฟล์นี้", "รูปใบเสร็จ รูปใส่ปุ๋ย สลิปโอนเงิน รูปโปรไฟล์ และรหัสผ่าน"],
      ["ช่องภาษาอังกฤษด้านขวา", "ข้อมูลดิบของระบบ ใช้ถ้าต้องกู้คืน ไม่ต้องลบ"],
      ...sheets.map((s) => [`แผ่น ${s.name}`, `${s.rows.length} รายการ`]),
    ],
  };
  return toXlsx([about, ...sheets]);
}
