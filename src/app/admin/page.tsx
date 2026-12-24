import { HomeHero } from "@/components/home-hero";
import { Card, Figures, PageHeader } from "@/components/ui";
import { getLastBackup, getOverview } from "@/features/admin/queries";
import { requireRole } from "@/lib/auth";
import { num, whenText } from "@/lib/format";

export default async function AdminHome() {
  const profile = await requireRole("admin");
  const ready = "deleted_at" in profile; // ช่องจากไฟล์ SQL 011
  const [o, backup] = await Promise.all([getOverview(), ready ? getLastBackup() : null]);
  return (
    <div className="space-y-4">
      <HomeHero name={profile.full_name} />
      <PageHeader title="ภาพรวมระบบ" />
      <Card>
        <Figures items={[
          { label: "เจ้าของสวน", value: `${o.owners} คน` },
          { label: "คนกรีดยาง", value: `${o.tappers} คน` },
          { label: "บัญชีถูกระงับ", value: `${o.suspended} คน` },
          { label: "แปลงยาง", value: `${o.plots} แปลง` },
          { label: "พื้นที่รวม", value: num(o.area_rai, "ไร่") },
          { label: "ใบเสร็จทั้งหมด", value: `${o.slips} ใบ` },
        ]} />
      </Card>
      {ready && (
        <Card title="สำรองข้อมูล">
          <p>{backup ? <>ดาวน์โหลดล่าสุด <strong>{whenText(backup.created_at)}</strong></> : <strong>ยังไม่เคยสำรอง</strong>}</p>
          <p className="mb-4 text-muted">ได้ไฟล์ Excel ของทุกสวน เก็บไว้ในคอมหรือ Google Drive เดือนละครั้งก็พอ เพราะ Supabase แบบฟรีไม่สำรองให้ ในไฟล์ไม่มีรูปถ่ายและรหัสผ่าน</p>
          <a href="/admin/backup" download className="btn btn-primary">ดาวน์โหลด Excel</a>
        </Card>
      )}
    </div>
  );
}
