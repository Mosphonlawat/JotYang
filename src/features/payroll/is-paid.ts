import type { InPayroll } from "@/types";

// จ่ายค่าจ้างแล้ว แก้ไม่ได้จนกว่าเจ้าของจะยกเลิกการจ่าย (ใบของคนอื่นที่มองไม่เห็นสถานะ ถือว่าจ่ายแล้วไว้ก่อน)
export const isPaid = (item: InPayroll) => Boolean(item.payroll_id) && item.payroll?.status !== "unpaid";
