import { ActionForm } from "@/components/action-form";
import { Card, Field } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types";
import { changePassword } from "./actions";

// เคยตั้งรหัสผ่านไหม แยกออกมาให้หน้าโปรไฟล์ดึงพร้อมข้อมูลอื่น
export const getPassword = async () => (await createClient()).rpc("has_password");

type Props = { profile: Profile; password: Awaited<ReturnType<typeof getPassword>> };

export async function PasswordCard({ profile, password }: Props) {
  const { data: auth } = await (await createClient()).auth.getClaims();
  const email = auth?.claims.email;
  const google = auth?.claims.app_metadata?.providers?.includes("google");
  const hasPassword = password.data !== false;
  const ways = [
    hasPassword && !password.error && `เบอร์โทร ${profile.phone} กับรหัสผ่าน`, // error = ยังไม่ได้รันไฟล์ SQL 010
    hasPassword && email && `อีเมล ${email} กับรหัสผ่าน`,
    google && `ปุ่ม Google บัญชี ${email}`,
  ].filter(Boolean);

  return (
    <Card title={hasPassword ? "เปลี่ยนรหัสผ่าน" : "ตั้งรหัสผ่าน"}>
      <div className="mb-4">
        <p className="text-muted">ตอนนี้เข้าสู่ระบบได้ด้วย</p>
        <ul className="list-disc pl-5 wrap-anywhere">{ways.map((way) => <li key={String(way)}>{way}</li>)}</ul>
        {!hasPassword && <p className="mt-2 text-muted">ตั้งรหัสผ่านไว้ จะเข้าด้วยเบอร์โทร {profile.phone} ได้อีกทาง</p>}
      </div>
      <ActionForm key={String(hasPassword)} action={changePassword} submit={hasPassword ? "เปลี่ยนรหัสผ่าน" : "ตั้งรหัสผ่าน"}>
        {/* ให้ตัวช่วยจำรหัสผ่านของเบราว์เซอร์รู้ว่าเป็นของบัญชีไหน */}
        <input className="hidden" name="username" autoComplete="username" defaultValue={profile.phone} readOnly />
        {hasPassword && <Field label="รหัสผ่านเดิม"><input className="field" type="password" name="current" autoComplete="current-password" required /></Field>}
        <Field label="รหัสผ่านใหม่" hint="อย่างน้อย 8 ตัว"><input className="field" type="password" name="password" minLength={8} autoComplete="new-password" required /></Field>
        <Field label="รหัสผ่านใหม่อีกครั้ง"><input className="field" type="password" name="again" minLength={8} autoComplete="new-password" required /></Field>
      </ActionForm>
    </Card>
  );
}
