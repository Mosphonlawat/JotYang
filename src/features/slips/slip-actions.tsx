import { ActionForm } from "@/components/action-form";
import Link from "@/components/link";
import { SheetButton } from "@/components/sheet-button";
import { isPaid } from "@/features/payroll/is-paid";
import type { Role } from "@/types";
import { confirmSlip, deleteSlip } from "./actions";
import type { SlipWithPhoto } from "./queries";
import { SlipForm, type SlipEdit } from "./slip-form";

// ปุ่มของใบเสร็จหนึ่งใบ ใช้ทั้งในตารางและการ์ด: เจ้าของแก้ได้จนกว่าจะจ่ายค่าจ้าง คนกรีดแก้ได้จนกว่าเจ้าของจะยืนยันหรือเลิกงานแปลงนั้น ผู้ดูแลระบบดูได้อย่างเดียว
// edit = ข้อมูลสำหรับฟอร์มแก้ไข ไม่ส่งมา = ไม่มีปุ่มแก้ไข (หน้าหลัก)
export function SlipActions({ slip, role, edit, compact }: { slip: SlipWithPhoto; role: Role; edit?: SlipEdit; compact?: boolean }) {
  const pending = slip.status === "pending", paid = isPaid(slip);
  if (role === "admin") {
    return slip.agreement_id && <span className="text-muted">{paid ? "จ่ายค่าจ้างแล้ว" : slip.payroll_id ? "ทำใบค่าจ้างแล้ว ยังไม่จ่าย" : "ยังไม่คิดค่าจ้าง"}</span>;
  }
  if (role === "tapper" && (!pending || slip.agreement?.status !== "active")) return null;
  if (paid) return <Link href={`/owner/payroll/${slip.payroll_id}`} className="font-semibold text-brand underline">จ่ายค่าจ้างแล้ว</Link>;
  const button = compact ? "compact" : "";
  return (
    <div className={`flex flex-wrap gap-2 ${button}`}>
      {role === "owner" && pending && <ActionForm action={confirmSlip} submit={compact ? "ยืนยัน" : "ยืนยันใบเสร็จ"} className={button} hidden={{ id: slip.id }} />}
      {edit && <SheetButton title="แก้ใบเสร็จ"><SlipForm {...edit} slip={slip} /></SheetButton>}
      <ActionForm action={deleteSlip} submit="ลบ" tone="danger" className={button} hidden={{ id: slip.id }}
        confirm={`ลบใบเสร็จนี้? ${slip.payroll_id ? "ยอดในใบค่าจ้างจะลดลงด้วย " : ""}กู้คืนไม่ได้`} />
    </div>
  );
}
