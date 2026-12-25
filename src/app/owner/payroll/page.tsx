import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { DataTable } from "@/components/data-table";
import Link from "@/components/link";
import { SheetButton } from "@/components/sheet-button";
import { Badge, Card, Empty, Field, Fold, PageHeader } from "@/components/ui";
import { payrollLabel } from "@/config/labels";
import { getAgreements } from "@/features/agreements/queries";
import { createPayroll, deleteAdvance } from "@/features/payroll/actions";
import { AdvanceForm, WorkerSelect } from "@/features/payroll/advance-form";
import { advanceDue, getAdvances, getPayrolls } from "@/features/payroll/queries";
import { baht, monthInfo, thaiDate, today } from "@/lib/format";
import type { Search } from "@/lib/query";

export const metadata: Metadata = { title: "ค่าจ้าง" };

export default async function PayrollPage({ searchParams }: Search) {
  const { add } = await searchParams; // มาจากปุ่ม + ให้เปิดฟอร์มนั้นเลย
  const [payrolls, advances, agreements] = await Promise.all([getPayrolls(), getAdvances(), getAgreements()]);
  const now = today();
  const workers = agreements.filter((a) => a.status === "active" || a.status === "ended");

  return (
    <div className="space-y-4">
      <PageHeader title="ค่าจ้าง" />
      {!workers.length ? <Empty>ยังไม่มีคนกรีดที่ตอบรับข้อตกลง เพิ่มคนกรีดได้ในหน้าแปลงยาง</Empty> : (
        <>
          <Fold key={`payroll ${add}`} title="ทำใบสรุปค่าจ้าง" open={add === "payroll"}>
            <ActionForm action={createPayroll} submit="คำนวณค่าจ้าง" keep>
              <WorkerSelect workers={workers} />
              <div className="grid grid-cols-2 gap-4">
                <Field label="ตั้งแต่"><input className="field" type="date" name="start" defaultValue={monthInfo().first} required /></Field>
                <Field label="ถึง"><input className="field" type="date" name="end" defaultValue={now} max={now} required /></Field>
              </div>
            </ActionForm>
          </Fold>
          <Fold key={`advance ${add}`} title="จดเงินเบิกล่วงหน้า" open={add === "advance"}>
            <AdvanceForm workers={workers} today={now} />
          </Fold>
        </>
      )}
      {payrolls.length > 0 && (
        <DataTable rows={payrolls} columns={[
          { head: "คนกรีด", cell: (p) => <strong>{p.agreement.tapper.full_name}</strong> },
          { head: "แปลง", cell: (p) => p.agreement.plot.name },
          { head: "ช่วงวันที่", cell: (p) => `${thaiDate(p.period_start)} ถึง ${thaiDate(p.period_end)}` },
          { head: "หักเงินเบิก", right: true, cell: (p) => baht(p.advance_deducted) },
          { head: "จ่ายสุทธิ", right: true, cell: (p) => <strong>{baht(p.net_amount)}</strong> },
          { head: "สถานะ", cell: (p) => <Badge tone={p.status === "unpaid" ? "warn" : "good"}>{payrollLabel[p.status]}</Badge> },
          { head: "ใบสรุป", cell: (p) => <Link className="font-semibold text-brand underline" href={`/owner/payroll/${p.id}`}>เปิดดู</Link> },
        ]} />
      )}
      <Card title="ใบสรุปค่าจ้าง" className={payrolls.length ? "lg:hidden" : ""}>
        {!payrolls.length && <Empty>ยังไม่มีใบสรุป</Empty>}
        <ul className="divide-y divide-line">
          {payrolls.map((p) => (
            <li key={p.id}>
              <Link href={`/owner/payroll/${p.id}`} className="flex flex-wrap items-center gap-3 py-3 hover:bg-paper">
                <span className="min-w-48 flex-1">
                  <span className="block font-semibold wrap-anywhere">{p.agreement.tapper.full_name} · {p.agreement.plot.name}</span>
                  <span className="text-sm text-muted">{thaiDate(p.period_start)} ถึง {thaiDate(p.period_end)}</span>
                </span>
                <Badge tone={p.status === "unpaid" ? "warn" : "good"}>{payrollLabel[p.status]}</Badge>
                <span className="font-bold tabular-nums">{baht(p.net_amount)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      {advances.length > 0 && (
        <Card title="เงินเบิกล่วงหน้า">
          <ul className="divide-y divide-line">
            {advances.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-48 flex-1">
                  <p className="font-semibold wrap-anywhere">{a.agreement.tapper.full_name} · {baht(a.amount)}</p>
                  <p className="text-sm text-muted wrap-anywhere">{thaiDate(a.paid_on)} · {a.agreement.plot.name}{a.note && ` · ${a.note}`}</p>
                </div>
                <span>{advanceDue(a) > 0 ? `ค้างหัก ${baht(advanceDue(a))}` : "หักครบแล้ว"}</span>
                {!a.deductions.some((d) => d.payroll?.status !== "unpaid") && (
                  <div className="flex gap-2">
                    <SheetButton title="แก้เงินเบิก"><AdvanceForm workers={workers} today={now} advance={a} /></SheetButton>
                    <ActionForm action={deleteAdvance} submit="ลบ" tone="danger" className="" hidden={{ id: a.id }} confirm={`ลบเงินเบิก ${a.agreement.tapper.full_name} ${baht(a.amount)}?`} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
