import { notFound } from "next/navigation";
import { z } from "zod";
import { ActionForm } from "@/components/action-form";
import { PhotoButton } from "@/components/photo-button";
import { PrintButton } from "@/components/print-button";
import { SheetButton } from "@/components/sheet-button";
import { Badge, Card, PageHeader } from "@/components/ui";
import { payrollLabel } from "@/config/labels";
import { cancelPayroll, unpayPayroll } from "@/features/payroll/actions";
import { PromptPayCard } from "@/features/payroll/promptpay-card";
import { getPayroll } from "@/features/payroll/queries";
import { TransferForm } from "@/features/payroll/transfer-form";
import { requireRole } from "@/lib/auth";
import { agreementTerms, baht, thaiDate } from "@/lib/format";
import { withPhotos } from "@/lib/query";

export default async function PayrollDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [p, owner] = await Promise.all([getPayroll(id), requireRole("owner")]);
  if (!p) notFound();
  const { full_name, phone, promptpay } = p.agreement.tapper;
  const unpaid = p.status === "unpaid";
  const [{ photos }] = await withPhotos("payroll", [p]);
  const transfer = { id: p.id, plotId: p.agreement.plot_id, saved: p.photo_paths && photos };
  const lines: [string, string][] = [
    ["คนกรีด", phone ? `${full_name} (${phone})` : full_name],
    ["แปลง", p.agreement.plot.name],
    ["ช่วงวันที่", `${thaiDate(p.period_start)} ถึง ${thaiDate(p.period_end)}`],
    ["ข้อตกลง", agreementTerms(p.agreement)],
    p.agreement.kind === "share" ? ["ส่วนแบ่งจากการขาย", baht(p.share_amount)] : ["ค่าจ้างรายวัน", baht(p.daily_amount)],
    ["วันที่กรีด", `${p.days_worked} วัน`],
    ["หักเงินเบิกล่วงหน้า", baht(p.advance_deducted)],
  ];

  return (
    <div className="max-w-xl space-y-4">
      <PageHeader title="ใบสรุปค่าจ้าง" detail><Badge tone={unpaid ? "warn" : "good"}>{payrollLabel[p.status]}</Badge></PageHeader>
      <Card>
        {owner.farm_name && (
          <div className="mb-4 border-b border-line pb-4 wrap-anywhere">
            <p className="text-xl font-bold">{owner.farm_name}</p>
            {owner.address && <p className="whitespace-pre-line text-muted">{owner.address}</p>}
            <p className="text-muted">{owner.full_name} {owner.phone}</p>
          </div>
        )}
        <dl className="space-y-3">
          {lines.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4"><dt className="shrink-0 text-muted">{label}</dt><dd className="min-w-0 text-right wrap-anywhere tabular-nums">{value}</dd></div>
          ))}
          <div className="flex justify-between gap-4 border-t-2 border-ink pt-3 text-xl font-bold"><dt>จ่ายสุทธิ</dt><dd className="tabular-nums">{baht(p.net_amount)}</dd></div>
        </dl>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 empty:hidden">
          {p.paid_on && <p className="text-muted">จ่ายเมื่อ {thaiDate(p.paid_on)}</p>}
          <PhotoButton title="สลิปโอนเงิน" label="ดูสลิปโอนเงิน" photos={photos} />
        </div>
      </Card>
      {unpaid && <p className="no-print text-muted">แก้ใบเสร็จ วันกรีด หรือเงินเบิกในช่วงนี้ได้ ยอดในใบนี้เปลี่ยนตามจนกว่าจะบันทึกว่าจ่ายแล้ว</p>}
      {unpaid && Number(p.net_amount) > 0 && (promptpay
        ? <PromptPayCard name={full_name} phone={promptpay} amount={Number(p.net_amount)} />
        : <p className="no-print text-sm text-muted">ถ้าคนกรีดใส่เบอร์พร้อมเพย์ในหน้าข้อมูลส่วนตัว จะมี QR ให้สแกนจ่ายตรงนี้</p>
      )}
      <div className="no-print flex flex-wrap gap-3">
        {unpaid && (
          <SheetButton key="pay" title={`ยืนยันว่าจ่าย ${baht(p.net_amount)} ให้${full_name} แล้ว?`} label="บันทึกว่าจ่ายแล้ว" className="btn btn-primary">
            <TransferForm {...transfer} net={Number(p.net_amount)} />
          </SheetButton>
        )}
        {!unpaid && transfer.saved && (
          <SheetButton key="slip" title="สลิปโอนเงิน" label={photos.length ? "แก้สลิป" : "แนบสลิปโอนเงิน"}><TransferForm {...transfer} /></SheetButton>
        )}
        <PrintButton />
        {unpaid ? (
          <ActionForm key="cancel" action={cancelPayroll} submit="ยกเลิกใบนี้" tone="danger" className="" hidden={{ id: p.id }} confirm={`ยกเลิกใบสรุปนี้? ใบเสร็จและวันกรีดจะกลับไปเป็นยังไม่คิดค่าจ้าง${photos.length ? " สลิปที่แนบไว้จะถูกลบด้วย" : ""}`} />
        ) : (
          <ActionForm key="unpay" action={unpayPayroll} submit="ยกเลิกการจ่าย" tone="danger" className="" hidden={{ id: p.id }}
            confirm={`ยกเลิกการจ่าย ${baht(p.net_amount)}? ใบนี้จะกลับเป็นยังไม่จ่าย แก้ใบเสร็จให้ถูกแล้วค่อยบันทึกว่าจ่ายใหม่${photos.length ? " สลิปที่แนบไว้ยังอยู่" : ""}`} />
        )}
      </div>
    </div>
  );
}
