import type { Metadata } from "next";
import Link from "@/components/link";
import { Card, Fold, PageHeader } from "@/components/ui";
import { AgreementForm } from "@/features/agreements/agreement-form";
import { InviteCard } from "@/features/invites/invite-card";
import { getOpenInvites } from "@/features/invites/queries";
import { getPlots } from "@/features/plots/queries";
import { today } from "@/lib/format";

export const metadata: Metadata = { title: "เชิญคนกรีด" };

export default async function InvitePage() {
  const [plots, invites] = await Promise.all([getPlots(), getOpenInvites()]);
  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title="เชิญคนกรีด" />
      {!plots.length ? (
        <Card title="เพิ่มแปลงยางก่อน">
          <p className="mb-4">คำเชิญต้องผูกกับแปลงที่จะให้คนกรีดดูแล</p>
          <Link className="btn btn-primary" href="/owner/plots">เพิ่มแปลงยาง</Link>
        </Card>
      ) : (
        <>
          {invites.map((i) => <InviteCard key={i.id} invite={i} />)}
          <Fold key={invites.length ? "more" : "first"} title={invites.length ? "สร้างคำเชิญเพิ่ม" : "สร้างคำเชิญ"} open={!invites.length}>
            <AgreementForm by="invite" plots={plots} today={today()} />
          </Fold>
          <p className="text-sm text-muted">คนกรีดจะเห็นเงื่อนไขก่อน และเข้าดูแลสวนได้เมื่อกดยอมรับ คำเชิญหนึ่งใช้ได้คนเดียว อายุ 7 วัน</p>
        </>
      )}
    </div>
  );
}
