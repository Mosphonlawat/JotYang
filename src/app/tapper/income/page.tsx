import type { Metadata } from "next";
import { PhotoButton } from "@/components/photo-button";
import { Badge, Card, Dotted, Empty, Figures, PageHeader } from "@/components/ui";
import { payrollLabel } from "@/config/labels";
import { advanceDue, getAdvances, getPayrolls } from "@/features/payroll/queries";
import { baht, thaiDate } from "@/lib/format";
import { withPhotos } from "@/lib/query";

export const metadata: Metadata = { title: "รายได้" };

export default async function IncomePage() {
  const [payrolls, advances] = await Promise.all([getPayrolls().then((list) => withPhotos("payroll", list)), getAdvances()]);
  const total = (paid: boolean) => payrolls.filter((p) => (p.status !== "unpaid") === paid).reduce((t, p) => t + Number(p.net_amount), 0);
  return (
    <div className="space-y-4">
      <PageHeader title="รายได้" />
      <Card>
        <Figures items={[
          { label: "จ่ายแล้วทั้งหมด", value: baht(total(true)) },
          { label: "รอจ่าย", value: baht(total(false)) },
          { label: "เงินเบิกค้างหัก", value: baht(advances.reduce((t, a) => t + advanceDue(a), 0)) },
        ]} />
      </Card>
      <Card title="ใบสรุปค่าจ้าง">
        {!payrolls.length && <Empty>ยังไม่มีใบสรุปค่าจ้าง</Empty>}
        <ul className="divide-y divide-line">
          {payrolls.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-48 flex-1">
                <p className="font-semibold"><Dotted text={`${p.agreement.plot.name} · ${thaiDate(p.period_start)} ถึง ${thaiDate(p.period_end)}`} /></p>
                <p className="text-sm text-muted">
                  <Dotted text={`กรีด ${p.days_worked} วัน · ก่อนหัก ${baht(Number(p.share_amount) + Number(p.daily_amount))} · หักเงินเบิก ${baht(p.advance_deducted)}`} />
                </p>
                <PhotoButton title="สลิปโอนเงิน" label="ดูสลิปโอนเงิน" photos={p.photos} />
              </div>
              <Badge tone={p.status === "unpaid" ? "warn" : "good"}>{payrollLabel[p.status]}</Badge>
              <span className="font-bold tabular-nums">{baht(p.net_amount)}</span>
            </li>
          ))}
        </ul>
      </Card>
      {advances.length > 0 && (
        <Card title="เงินเบิกล่วงหน้า">
          <ul className="divide-y divide-line">
            {advances.map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-3 py-3">
                <span className="min-w-0 wrap-anywhere">{thaiDate(a.paid_on)} · {baht(a.amount)}{a.note && ` · ${a.note}`}</span>
                <span>{advanceDue(a) > 0 ? `ค้างหัก ${baht(advanceDue(a))}` : "หักครบแล้ว"}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
