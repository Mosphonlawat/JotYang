import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AppShell } from "@/components/app-shell";
import Link from "@/components/link";
import { Card, PageHeader } from "@/components/ui";
import { signOut } from "@/features/auth/actions";
import { acceptInvite } from "@/features/invites/actions";
import { previewInvite } from "@/features/invites/queries";
import { getProfile, requireRole } from "@/lib/auth";
import { num, rateTerms, thaiDate } from "@/lib/format";
import { readCode } from "@/lib/invite-code";

export const metadata: Metadata = { title: "คำเชิญดูแลสวน" };

// ปลายทางของ QR (คนที่ยังไม่ล็อกอิน proxy.ts จะพาไปล็อกอินก่อนแล้วกลับมาหน้านี้)
export default async function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const code = readCode((await params).code);
  if (code && !(await getProfile())) redirect(`/welcome?next=/join/${code}`);
  const profile = await requireRole();
  const invite = code && profile.role === "tapper" ? await previewInvite(code) : null;

  return (
    <AppShell profile={profile}>
      <div className="max-w-xl">
        <PageHeader title="คำเชิญดูแลสวน" detail />
        {profile.role !== "tapper" ? (
          <Card title="ต้องใช้บัญชีคนกรีดยาง">
            <p className="mb-4">ตอนนี้เข้าสู่ระบบด้วยบัญชีอื่นอยู่ ถ้าเป็นคนกรีด ให้ออกจากระบบแล้วสแกน QR อีกครั้ง</p>
            <form action={signOut}><button className="btn btn-plain">ออกจากระบบ</button></form>
          </Card>
        ) : !invite ? (
          <Card title="โค้ดนี้ใช้ไม่ได้">
            <p className="mb-4">โค้ดอาจหมดอายุ ถูกยกเลิก หรือมีคนใช้ไปแล้ว ขอโค้ดใหม่จากเจ้าของสวน</p>
            <Link className="btn btn-primary" href="/tapper/join">กรอกโค้ดอื่น</Link>
          </Card>
        ) : (
          <Card>
            {invite.farm_name && <p className="text-lg font-semibold wrap-anywhere text-brand-dark">{invite.farm_name}</p>}
            <p className="text-2xl font-bold wrap-anywhere">{invite.plot_name}</p>
            <p className="mb-5 wrap-anywhere whitespace-pre-line text-muted">{num(invite.area_rai, "ไร่")}{invite.address && ` · ${invite.address}`}</p>
            <dl className="mb-6 space-y-3 border-y border-line py-4">
              {[["เจ้าของสวน", invite.owner_name], ["เบอร์โทร", invite.owner_phone], ["ค่าจ้าง", rateTerms(invite.kind, invite.rate)], ["เริ่มงาน", thaiDate(invite.start_date)]].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4"><dt className="text-muted">{label}</dt><dd className="text-right font-semibold">{value}</dd></div>
              ))}
            </dl>
            <div className="flex flex-wrap items-start gap-3">
              <ActionForm action={acceptInvite} submit="ยอมรับและเข้าดูแลสวน" className="space-y-3" hidden={{ code: code! }} />
              <Link className="btn btn-plain" href="/tapper">ไว้ก่อน</Link>
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
