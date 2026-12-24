import { agreementLabel, payrollLabel, productLabel, roleLabel, skipReasonLabel, slipLabel, tappingLabel } from "@/config/labels";
import type { CellType } from "@/lib/xlsx";

export type Field = { key: string; head: string; type: CellType; labels?: Record<string, string> };
type Table = { name: string; title: string[]; fields: Field[] };

const field = (key: string, head: string, type: CellType = "text", labels?: Record<string, string>): Field => ({ key, head, type, labels });
const yes = { true: "ใช่", false: "ไม่ใช่" };
const plot = field("plot", "แปลง"), tapper = field("tapper", "คนกรีด"), note = field("note", "หมายเหตุ"), by = field("creator", "คนจด");

// ชื่อภาษาไทยของแต่ละตารางและแต่ละช่อง ใช้ร่วมกันในหน้าประวัติและไฟล์สำรอง (title = ช่องที่บอกว่าเป็นรายการไหน)
export const tables: Record<string, Table> = {
  weigh_slips: {
    name: "ใบเสร็จการขาย", title: ["plot", "sold_on"], fields: [
      field("sold_on", "วันที่ขาย", "date"), plot, tapper, field("product", "ผลผลิต", "text", productLabel),
      field("gross_kg", "น้ำหนักรวม (กก.)", "number"), field("tare_kg", "น้ำหนักภาชนะ (กก.)", "number"), field("net_kg", "น้ำหนักสุทธิ (กก.)", "number"),
      field("drc_pct", "% DRC", "number"), field("price_per_kg", "ราคาต่อกิโล", "money"), field("total_amount", "ยอดเงิน", "money"),
      field("tapper_amount", "ส่วนคนกรีด", "money"), field("owner_amount", "ส่วนเจ้าของ", "money"), field("status", "สถานะ", "text", slipLabel), note, by, field("photo_path", "รูป"),
    ],
  },
  payrolls: {
    name: "ใบค่าจ้าง", title: ["tapper", "plot", "period_start", "period_end"], fields: [
      field("period_start", "ตั้งแต่", "date"), field("period_end", "ถึง", "date"), plot, tapper, field("share_amount", "ส่วนแบ่ง", "money"),
      field("days_worked", "วันที่กรีด", "number"), field("daily_amount", "ค่าจ้างรายวัน", "money"), field("advance_deducted", "หักเงินเบิก", "money"),
      field("net_amount", "จ่ายสุทธิ", "money"), field("status", "สถานะ", "text", payrollLabel), field("paid_on", "จ่ายเมื่อ", "date"), field("photo_paths", "สลิปโอนเงิน"),
    ],
  },
  advances: { name: "เงินเบิก", title: ["tapper", "paid_on"], fields: [field("paid_on", "วันที่ให้", "date"), plot, tapper, field("amount", "จำนวนเงิน", "money"), note] },
  incomes: { name: "รายรับอื่น", title: ["source", "received_on"], fields: [field("received_on", "วันที่", "date"), field("source", "ได้จาก"), plot, field("amount", "จำนวนเงิน", "money"), note] },
  expenses: { name: "รายจ่าย", title: ["category", "spent_on"], fields: [field("spent_on", "วันที่", "date"), field("category", "หมวด"), plot, field("amount", "จำนวนเงิน", "money"), note] },
  tapping_days: {
    name: "วันกรีด", title: ["plot", "tap_date"], fields: [
      field("tap_date", "วันที่", "date"), plot, field("tapper", "คนกรีด"), field("status", "สถานะ", "text", tappingLabel), field("skip_reason", "เหตุผลที่งด", "text", skipReasonLabel),
      field("shifted", "เลื่อนรอบ", "text", yes), field("acid_done", "หยอดกรดแล้ว", "text", yes), note, field("recorder", "คนจด"),
    ],
  },
  fertilizer_logs: {
    name: "ใส่ปุ๋ย", title: ["plot", "applied_on"], fields: [
      field("applied_on", "วันที่", "date"), plot, field("formula", "สูตร"), field("amount_kg", "ปริมาณ (กก.)", "number"), field("next_due_on", "รอบถัดไป", "date"), note, by, field("photo_paths", "รูป"),
    ],
  },
  plots: {
    name: "แปลงยาง", title: ["name"], fields: [
      field("name", "ชื่อแปลง"), field("owner", "เจ้าของ"), field("product", "ประเภทยาง", "text", productLabel), field("area_rai", "พื้นที่ (ไร่)", "number"),
      field("tree_count", "จำนวนต้น", "number"), field("planted_on", "วันที่ปลูก", "date"), field("location_name", "ที่ตั้ง"), note,
    ],
  },
  agreements: {
    name: "ข้อตกลงค่าจ้าง", title: ["tapper", "plot"], fields: [
      plot, tapper, field("kind", "แบบ", "text", { share: "แบ่งเปอร์เซ็นต์", daily: "รายวัน" }), field("tapper_share_pct", "คนกรีดได้ (%)", "number"), field("daily_wage", "ค่าจ้างต่อวัน", "money"),
      field("start_date", "เริ่ม", "date"), field("end_date", "สิ้นสุด", "date"), field("status", "สถานะ", "text", agreementLabel),
    ],
  },
  profiles: {
    name: "บัญชีผู้ใช้", title: ["full_name"], fields: [
      field("full_name", "ชื่อ"), field("phone", "เบอร์โทร"), field("role", "บทบาท", "text", roleLabel), field("status", "สถานะ", "text", { active: "ใช้งานได้", suspended: "ระงับ" }),
      field("farm_name", "ชื่อสวน"), field("address", "ที่อยู่"), field("promptpay", "พร้อมเพย์"), field("deleted_at", "ลบบัญชีเมื่อ", "time"),
    ],
  },
};
