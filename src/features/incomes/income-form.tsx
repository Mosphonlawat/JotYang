import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/ui";
import type { Income, Plot } from "@/types";
import { saveIncome } from "./actions";

// ใช้ทั้งจดใหม่และแก้ไข (ส่ง income มา)
export function IncomeForm({ plots, today, income }: { plots: Plot[]; today: string; income?: Income }) {
  return (
    <ActionForm action={saveIncome} submit={income ? "บันทึกการแก้ไข" : "บันทึกรายรับ"} hidden={{ id: income?.id }}>
      <Field label="ได้เงินจากอะไร"><input className="field" name="source" defaultValue={income?.source} maxLength={80} placeholder="เช่น ขายไม้ยาง เงินช่วยเหลือ" required /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="จำนวนเงิน (บาท)"><input className="field" name="amount" type="number" step="0.01" min="0.01" inputMode="decimal" defaultValue={income?.amount} required /></Field>
        <Field label="วันที่ได้รับ"><input className="field" name="received_on" type="date" defaultValue={income?.received_on ?? today} required /></Field>
      </div>
      <Field label="แปลง">
        <select className="field" name="plot_id" defaultValue={income?.plot_id ?? ""}><option value="">ส่วนกลาง ไม่ระบุแปลง</option>{plots.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      </Field>
      <Field label="หมายเหตุ"><input className="field" name="note" defaultValue={income?.note ?? ""} maxLength={500} /></Field>
    </ActionForm>
  );
}
