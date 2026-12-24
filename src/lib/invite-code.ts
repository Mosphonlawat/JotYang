export const CODE_PATTERN = /^[2-9A-HJ-NP-Z]{8}$/;

export const formatCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

// รับได้ทั้งโค้ดที่พิมพ์ (abcd-2345) และลิงก์เต็มจาก QR (https://.../join/ABCD2345)
export function readCode(input: string): string | null {
  const last = input.trim().split(/[?#]/)[0].split("/").filter(Boolean).pop() ?? "";
  const code = last.replace(/[\s-]/g, "").toUpperCase();
  return CODE_PATTERN.test(code) ? code : null;
}

// ปลายทางหลังล็อกอิน อนุญาตเฉพาะหน้าคำเชิญ กันลิงก์พาออกไปเว็บอื่น
export function safeNext(next: unknown): string | null {
  return typeof next === "string" && /^\/join\/[2-9A-HJ-NP-Z]{8}$/.test(next) ? next : null;
}
