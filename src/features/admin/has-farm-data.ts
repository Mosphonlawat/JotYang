import type { Role, UserActivity } from "@/types";

// ลบบัญชีนี้แล้วข้อมูลสวนจะหายไปด้วยไหม ถ้าใช่ต้องพิมพ์ชื่อยืนยันก่อน
export const hasFarmData = (role?: Role, use?: UserActivity) => role === "owner" && Boolean(use && (use.plots || use.money));
