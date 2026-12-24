import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { Card, Field, PageHeader } from "@/components/ui";
import { openInvite } from "@/features/invites/actions";
import { QrScanner } from "@/features/invites/qr-scanner";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = { title: "เข้าร่วมสวน" };

export default async function JoinPage() {
  await requireRole("tapper");
  return (
    <div className="max-w-xl space-y-4">
      <PageHeader title="เข้าร่วมสวน" />
      <Card title="สแกน QR จากเจ้าของสวน"><QrScanner /></Card>
      <Card title="หรือกรอกโค้ด">
        <ActionForm action={openInvite} submit="ดูรายละเอียด" keep>
          <Field label="โค้ด 8 ตัว">
            <input className="field font-mono text-xl tracking-wider uppercase" name="code" placeholder="ABCD-2345" autoComplete="off" autoCapitalize="characters" required />
          </Field>
        </ActionForm>
      </Card>
    </div>
  );
}
