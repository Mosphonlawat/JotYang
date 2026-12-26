import { Banknote, BanknoteArrowDown, BanknoteArrowUp, CalendarDays, ChartColumn, CloudSun, HandCoins, History, House, QrCode, ReceiptText, Sprout, Tags, Trees, UserPlus, Users, Wallet, type LucideIcon } from "lucide-react";
import type { Role } from "@/types";

export type MenuItem = { href: string; label: string; short?: string; icon: LucideIcon }; // short = คำสั้นสำหรับแถบล่างของมือถือ

// main = แท็บล่างบนมือถือ, more = อยู่ในปุ่มเมนูของมือถือ (บนคอมแสดงทั้งหมดในแถบซ้าย)
// add = รายการให้เลือกในปุ่ม + ลิงก์พาไปหน้านั้นพร้อมเปิดฟอร์มให้เลย
export const menus: Record<Role, { main: MenuItem[]; more: MenuItem[]; add?: MenuItem[] }> = {
  owner: {
    main: [
      { href: "/owner", label: "หน้าหลัก", icon: House },
      { href: "/owner/tapping", label: "วันกรีด", icon: CalendarDays },
      { href: "/owner/slips", label: "ใบเสร็จการขาย", short: "ใบเสร็จ", icon: ReceiptText },
      { href: "/owner/payroll", label: "ค่าจ้าง", icon: Wallet },
    ],
    more: [
      { href: "/owner/weather", label: "พยากรณ์อากาศ", icon: CloudSun },
      { href: "/owner/plots", label: "แปลงยาง", icon: Trees },
      { href: "/owner/fertilizer", label: "ใส่ปุ๋ย", icon: Sprout },
      { href: "/owner/invite", label: "เชิญคนกรีด", icon: UserPlus },
      { href: "/owner/expenses", label: "รายรับรายจ่าย", icon: Banknote },
      { href: "/owner/reports", label: "รายงาน", icon: ChartColumn },
    ],
    add: [
      { href: "/owner/tapping?day=today", label: "วันกรีด", icon: CalendarDays },
      { href: "/owner/slips?add=1", label: "ใบเสร็จการขาย", icon: ReceiptText },
      { href: "/owner/expenses?add=expense", label: "รายจ่าย", icon: BanknoteArrowUp },
      { href: "/owner/expenses?add=income", label: "รายรับอื่น", icon: BanknoteArrowDown },
      { href: "/owner/fertilizer?add=1", label: "ใส่ปุ๋ย", icon: Sprout },
      { href: "/owner/payroll?add=advance", label: "เงินเบิก", icon: HandCoins },
      { href: "/owner/payroll?add=payroll", label: "ทำใบสรุปค่าจ้าง", icon: Wallet },
    ],
  },
  tapper: {
    main: [
      { href: "/tapper", label: "หน้าหลัก", icon: House },
      { href: "/tapper/tapping", label: "วันกรีด", icon: CalendarDays },
      { href: "/tapper/slips", label: "ใบเสร็จการขาย", short: "ใบเสร็จ", icon: ReceiptText },
      { href: "/tapper/income", label: "รายได้", icon: Wallet },
    ],
    more: [
      { href: "/tapper/weather", label: "พยากรณ์อากาศ", icon: CloudSun },
      { href: "/tapper/fertilizer", label: "ใส่ปุ๋ย", icon: Sprout },
      { href: "/tapper/join", label: "เข้าร่วมสวน", icon: QrCode },
    ],
    add: [
      { href: "/tapper/tapping?day=today", label: "วันกรีด", icon: CalendarDays },
      { href: "/tapper/slips?add=1", label: "ใบเสร็จการขาย", icon: ReceiptText },
      { href: "/tapper/fertilizer?add=1", label: "ใส่ปุ๋ย", icon: Sprout },
    ],
  },
  admin: {
    main: [
      { href: "/admin", label: "ภาพรวม", icon: ChartColumn },
      { href: "/admin/farms", label: "ทุกสวน", icon: Trees },
      { href: "/admin/users", label: "ผู้ใช้", icon: Users },
      { href: "/admin/history", label: "ประวัติ", icon: History },
    ],
    more: [{ href: "/admin/categories", label: "หมวดรายจ่าย", icon: Tags }],
  },
};

export const isActive = (path: string, href: string, role: Role) =>
  href === `/${role}` ? path === href : path.startsWith(href);
