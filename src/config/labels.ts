import type { AgreementStatus, PayrollStatus, ProductType, Role, SkipReason, SlipStatus, TappingStatus } from "@/types";

export const productLabel: Record<ProductType, string> = {
  latex: "น้ำยางสด",
  cup_lump: "ยางก้อนถ้วย",
  sheet: "ยางแผ่น",
  scrap: "ขี้ยาง",
};

// ประเภทยางที่เลือกให้แปลงได้ (ขี้ยางเป็นของเหลือ ไม่ใช่ประเภทของแปลง)
export const plotProducts = ["cup_lump", "latex", "sheet"] as const;

export const skipReasonLabel: Record<SkipReason, string> = { rain: "ฝนตก", rest: "พักต้น", busy: "ติดธุระ", other: "อื่น ๆ" };

export const roleLabel: Record<Role, string> = { admin: "ผู้ดูแลระบบ", owner: "เจ้าของสวน", tapper: "คนกรีดยาง" };

export const agreementLabel: Record<AgreementStatus, string> = {
  pending: "รอคนกรีดตอบรับ",
  active: "ใช้งานอยู่",
  declined: "ไม่ตกลง",
  ended: "สิ้นสุดแล้ว",
};

export const tappingLabel: Record<TappingStatus, string> = { planned: "ตามแผน", done: "กรีดแล้ว", skipped: "งดกรีด" };
export const slipLabel: Record<SlipStatus, string> = { pending: "รอยืนยัน", confirmed: "ยืนยันแล้ว" };
export const payrollLabel: Record<PayrollStatus, string> = {
  unpaid: "ยังไม่จ่าย",
  paid: "จ่ายแล้ว รอยืนยันรับเงิน",
  received: "รับเงินแล้ว",
};
