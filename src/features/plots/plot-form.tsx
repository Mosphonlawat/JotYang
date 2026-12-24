import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/ui";
import { plotProducts, productLabel } from "@/config/labels";
import type { Plot } from "@/types";
import { savePlot } from "./actions";

export function PlotForm({ plot }: { plot?: Plot }) {
  return (
    <ActionForm action={savePlot} submit="บันทึกแปลง" hidden={{ id: plot?.id }} keep={Boolean(plot)}>
      <fieldset>
        <legend className="mb-1 font-semibold">ประเภทยางที่ทำ</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {plotProducts.map((p) => (
            <label key={p} className="flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border border-line px-4 has-checked:border-brand has-checked:bg-wash has-checked:font-semibold">
              <input type="radio" name="product" value={p} defaultChecked={plot?.product === p} required className="size-5" />{productLabel[p]}
            </label>
          ))}
        </div>
        <p className="mt-1 text-sm text-muted">น้ำยางสดจะไม่มีสถานะหยอดกรดในปฏิทิน</p>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="ชื่อแปลง"><input className="field" name="name" defaultValue={plot?.name} required /></Field>
        <Field label="พื้นที่ (ไร่)"><input className="field" name="area_rai" type="number" step="0.01" min="0.01" inputMode="decimal" defaultValue={plot?.area_rai} required /></Field>
        <Field label="วันที่ปลูก" hint="ใช้คำนวณอายุต้นยาง ไม่แน่ใจใส่โดยประมาณได้"><input className="field" name="planted_on" type="date" defaultValue={plot?.planted_on ?? ""} /></Field>
        <Field label="จำนวนต้น"><input className="field" name="tree_count" type="number" min="1" inputMode="numeric" defaultValue={plot?.tree_count ?? ""} /></Field>
      </div>
      <Field label="หมายเหตุ"><input className="field" name="note" defaultValue={plot?.note ?? ""} /></Field>
    </ActionForm>
  );
}
