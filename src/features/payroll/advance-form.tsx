import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/ui";
import type { Advance, Agreement } from "@/types";
import { saveAdvance } from "./actions";

export function WorkerSelect({ workers, defaultValue }: { workers: Agreement[]; defaultValue?: string }) {
  return (
    <Field label="คนกรีด">
      <select className="field" name="agreement_id" defaultValue={defaultValue} required>
        {workers.map((a) => <option key={a.id} value={a.id}>{a.tapper?.full_name} · {a.plot.name}{a.status === "ended" ? " (สิ้นสุดแล้ว)" : ""}</option>)}
      </select>
    </Field>
  );
}

// ใช้ทั้งจดใหม่และแก้ไข (ส่ง advance มา)
export function AdvanceForm({ workers, today, advance }: { workers: Agreement[]; today: string; advance?: Advance }) {
  return (
    <ActionForm action={saveAdvance} submit={advance ? "บันทึกการแก้ไข" : "บันทึกเงินเบิก"} hidden={{ id: advance?.id }}>
      <WorkerSelect workers={workers} defaultValue={advance?.agreement_id} />
      <div className="grid grid-cols-2 gap-4">
        <Field label="จำนวนเงิน (บาท)"><input className="field" type="number" step="0.01" min="0.01" inputMode="decimal" name="amount" defaultValue={advance?.amount} required /></Field>
        <Field label="วันที่ให้"><input className="field" type="date" name="paid_on" defaultValue={advance?.paid_on ?? today} required /></Field>
      </div>
      <Field label="หมายเหตุ"><input className="field" name="note" defaultValue={advance?.note ?? ""} maxLength={500} /></Field>
    </ActionForm>
  );
}
