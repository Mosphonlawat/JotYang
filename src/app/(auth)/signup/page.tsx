import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import Link from "@/components/link";
import { Card, Field } from "@/components/ui";
import { signUp } from "@/features/auth/actions";
import { GoogleOption } from "@/features/auth/google-option";
import { RoleField } from "@/features/auth/role-field";
import { safeNext } from "@/lib/invite-code";
import type { Search } from "@/lib/query";

export const metadata: Metadata = { title: "สมัครสมาชิก" };

export default async function SignupPage({ searchParams }: Search) {
  const next = safeNext((await searchParams).next) ?? undefined;
  return (
    <Card title="สมัครสมาชิก">
      <ActionForm action={signUp} submit="สมัครสมาชิก" keep className="space-y-4 [&>button]:w-full" hidden={{ next }}>
        <RoleField invited={Boolean(next)} />
        <Field label="ชื่อ-นามสกุล"><input className="field" name="full_name" maxLength={120} autoComplete="name" required /></Field>
        <Field label="เบอร์โทร" hint="ใช้เบอร์นี้เข้าสู่ระบบ"><input className="field" name="phone" type="tel" autoComplete="tel" required /></Field>
        <Field label="รหัสผ่าน" hint="อย่างน้อย 8 ตัว"><input className="field" name="password" type="password" minLength={8} autoComplete="new-password" required /></Field>
      </ActionForm>
      <GoogleOption label="สมัครด้วย Google" path="/signup" next={next} />
      <p className="mt-6 border-t border-line pt-4">มีบัญชีแล้ว <Link className="font-semibold text-brand underline" href={next ? `/login?next=${next}` : "/login"}>เข้าสู่ระบบ</Link></p>
    </Card>
  );
}
