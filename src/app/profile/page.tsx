import type { Metadata } from "next";
import app from "../../../package.json";
import { ActionForm } from "@/components/action-form";
import { AppShell } from "@/components/app-shell";
import { Card, Field, PageHeader } from "@/components/ui";
import { updateProfile } from "@/features/profile/actions";
import { AvatarField } from "@/features/profile/avatar-field";
import { getPassword, PasswordCard } from "@/features/profile/password-card";
import { publicKey } from "@/features/push/crypto";
import { PushSettings } from "@/features/push/push-card";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = { title: "ข้อมูลส่วนตัว" };

export default async function ProfilePage() {
  const [profile, password] = await Promise.all([requireRole(), getPassword()]);
  const ready = "avatar" in profile; // ช่องใหม่มาจากไฟล์ SQL 009
  const pushKey = publicKey();

  return (
    <AppShell profile={profile}>
      <PageHeader title="ข้อมูลส่วนตัว" />
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Card>
          <ActionForm action={updateProfile} submit="บันทึก" keep>
            {ready && <AvatarField key={profile.avatar} name={profile.full_name} saved={profile.avatar ?? null} />}
            <Field label="ชื่อ-นามสกุล"><input className="field" name="full_name" defaultValue={profile.full_name} maxLength={120} autoComplete="name" required /></Field>
            <Field label="เบอร์โทร" hint="ใช้เข้าสู่ระบบด้วย ถ้าเปลี่ยน ครั้งหน้าให้เข้าด้วยเบอร์ใหม่"><input className="field" name="phone" type="tel" defaultValue={profile.phone} autoComplete="tel" required /></Field>
            {ready && profile.role === "tapper" && (
              <Field label="เบอร์พร้อมเพย์รับค่าจ้าง" hint="เจ้าของสวนจะเห็น QR สำหรับโอนในใบสรุปค่าจ้าง ไม่ใส่ก็ได้">
                <input className="field" name="promptpay" type="tel" inputMode="numeric" defaultValue={profile.promptpay ?? ""} placeholder="เบอร์มือถือที่ผูกพร้อมเพย์ไว้" />
              </Field>
            )}
            {ready && profile.role === "owner" && (
              <>
                <Field label="ชื่อสวน" hint="ขึ้นหัวใบสรุปค่าจ้าง และหน้าคำเชิญที่คนกรีดเห็น"><input className="field" name="farm_name" defaultValue={profile.farm_name ?? ""} maxLength={120} placeholder="เช่น สวนยางแม่สมศรี" /></Field>
                <Field label="ที่อยู่สวน"><textarea className="field min-h-24 py-2.5" name="address" defaultValue={profile.address ?? ""} maxLength={300} placeholder="บ้านเลขที่ หมู่ ตำบล อำเภอ จังหวัด" /></Field>
              </>
            )}
          </ActionForm>
        </Card>
        <div className="space-y-4">
          {profile.role !== "admin" && (
            <Card title="แจ้งเตือน">
              {pushKey ? <PushSettings publicKey={pushKey} /> : <p className="text-muted">ยังเปิดใช้ไม่ได้ ให้ผู้ดูแลเว็บตั้งค่าตาม README หัวข้อ &quot;แจ้งเตือน&quot; ก่อน</p>}
            </Card>
          )}
          <PasswordCard profile={profile} password={password} />
        </div>
      </div>
      <p className="mt-6 text-sm text-muted">JotYang เวอร์ชัน {app.version}</p>
    </AppShell>
  );
}
