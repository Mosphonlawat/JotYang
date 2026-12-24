import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Card, Field } from "@/components/ui";
import { createProfile, signOut } from "@/features/auth/actions";
import { RoleField } from "@/features/auth/role-field";
import { getProfile } from "@/lib/auth";
import { safeNext } from "@/lib/invite-code";
import type { Search } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "กรอกข้อมูลครั้งแรก" };

// เข้าด้วย Google ครั้งแรก: Google ไม่บอกเบอร์โทรและบทบาท จึงให้กรอกที่นี่ครั้งเดียว
export default async function WelcomePage({ searchParams }: Search) {
  const next = safeNext((await searchParams).next) ?? undefined;
  if (await getProfile()) redirect(next ?? "/");
  const { data: auth } = await (await createClient()).auth.getClaims();
  if (!auth?.claims) redirect("/login");

  return (
    <Card title="กรอกข้อมูลอีกนิดเดียว">
      <p className="mb-4 text-muted">เข้าด้วยบัญชี <span className="font-semibold wrap-anywhere text-ink">{auth.claims.email}</span> แล้ว ข้อมูลนี้กรอกครั้งแรกครั้งเดียว</p>
      <ActionForm action={createProfile} submit="เริ่มใช้งาน" keep className="space-y-4 [&>button]:w-full" hidden={{ next }}>
        <RoleField invited={Boolean(next)} />
        <Field label="ชื่อ-นามสกุล"><input className="field" name="full_name" defaultValue={auth.claims.user_metadata?.full_name} maxLength={120} autoComplete="name" required /></Field>
        <Field label="เบอร์โทร" hint="เจ้าของสวนกับคนกรีดใช้ติดต่อกัน"><input className="field" name="phone" type="tel" autoComplete="tel" required /></Field>
      </ActionForm>
      <form action={signOut} className="mt-6 border-t border-line pt-4">
        {next && <input type="hidden" name="next" value={next} />}
        <button className="font-semibold text-brand underline">ใช้บัญชีอื่น</button>
      </form>
    </Card>
  );
}
