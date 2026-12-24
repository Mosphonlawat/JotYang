import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/ui";
import type { Expense, ExpenseCategory, Plot } from "@/types";
import { saveExpense } from "./actions";

// ใช้ทั้งจดใหม่และแก้ไข (ส่ง expense มา)
export function ExpenseForm({ plots, categories, today, expense }: { plots: Plot[]; categories: ExpenseCategory[]; today: string; expense?: Expense }) {
  // หมวดที่ admin ซ่อนไปแล้ว ยังต้องเลือกค่าเดิมของรายการเก่าได้
  const choices = categories.filter((c) => c.is_active || c.id === expense?.category_id);
  return (
    <ActionForm action={saveExpense} submit={expense ? "บันทึกการแก้ไข" : "บันทึกรายจ่าย"} hidden={{ id: expense?.id }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="หมวด">
          <select className="field" name="category_id" defaultValue={expense?.category_id} required>{choices.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </Field>
        <Field label="แปลง">
          <select className="field" name="plot_id" defaultValue={expense?.plot_id ?? ""}><option value="">ส่วนกลาง ไม่ระบุแปลง</option>{plots.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </Field>
        <Field label="จำนวนเงิน (บาท)"><input className="field" name="amount" type="number" step="0.01" min="0.01" inputMode="decimal" defaultValue={expense?.amount} required /></Field>
        <Field label="วันที่จ่าย"><input className="field" name="spent_on" type="date" defaultValue={expense?.spent_on ?? today} required /></Field>
      </div>
      <Field label="รายละเอียด"><input className="field" name="note" defaultValue={expense?.note ?? ""} maxLength={500} /></Field>
    </ActionForm>
  );
}
