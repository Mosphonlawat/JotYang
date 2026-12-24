import { createBackup } from "@/features/admin/backup";
import { rpc } from "@/lib/action";
import { requireRole } from "@/lib/auth";
import { today } from "@/lib/format";

// ปุ่มดาวน์โหลดข้อมูลสำรองในหน้าแรกของผู้ดูแลระบบ
export async function GET() {
  await requireRole("admin");
  const file = await createBackup();
  await rpc("log_backup", {}, "");
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="jotyang-${today()}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
