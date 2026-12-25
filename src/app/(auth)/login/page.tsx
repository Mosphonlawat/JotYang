import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import Link from "@/components/link";
import { Card, Field } from "@/components/ui";
import { signIn } from "@/features/auth/actions";
import { GoogleOption } from "@/features/auth/google-option";
import { safeNext } from "@/lib/invite-code";
import type { Search } from "@/lib/query";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };

const problems: Record<string, string> = {
  google: "เข้าด้วย Google ไม่สำเร็จ ลองใหม่อีกครั้ง",
  closed: "บัญชี Google นี้ยังไม่เคยสมัคร และตอนนี้ระบบปิดรับสมัครอยู่",
  database: "ฐานข้อมูลยังไม่อัปเดต ให้ผู้ดูแลเว็บรันไฟล์ 010_login.sql ใน Supabase ก่อน แล้วลองใหม่",
};

export default async function LoginPage({ searchParams }: Search) {
  const query = await searchParams;
  const next = safeNext(query.next) ?? undefined;
  const problem = problems[String(query.error)];

  return (
    <Card title="เข้าสู่ระบบ">
      {problem && <p role="alert" className="mb-4 rounded-2xl bg-[#fbe6e6] p-4 text-bad">{problem}</p>}
      {next && <p className="mb-4 rounded-2xl bg-wash p-4">มีคำเชิญให้ดูแลสวน เข้าสู่ระบบหรือสมัครเป็นคนกรีดก่อน แล้วจะพาไปดูรายละเอียด</p>}
      <ActionForm action={signIn} submit="เข้าสู่ระบบ" keep className="space-y-4 [&>button]:w-full" hidden={{ next }}>
        <Field label="เบอร์โทรหรืออีเมล"><input className="field" name="account" inputMode="email" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required /></Field>
        <Field label="รหัสผ่าน"><input className="field" name="password" type="password" autoComplete="current-password" required /></Field>
      </ActionForm>
      <GoogleOption label="เข้าสู่ระบบด้วย Google" path="/login" next={next} />
      <div className="mt-6 space-y-1 border-t border-line pt-4">
        <p>ยังไม่มีบัญชี <Link className="font-semibold text-brand underline" href={next ? `/signup?next=${next}` : "/signup"}>สมัครสมาชิก</Link></p>
        <p className="text-muted">ลืมรหัสผ่าน ให้ผู้ดูแลระบบตั้งรหัสใหม่ให้</p>
      </div>
    </Card>
  );
}
