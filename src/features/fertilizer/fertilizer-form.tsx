"use client";

import { useId, useState } from "react";
import { ActionForm } from "@/components/action-form";
import { PhotoPicker } from "@/components/photo-picker";
import { Field } from "@/components/ui";
import type { ActionState } from "@/lib/action";
import { addMonths } from "@/lib/format";
import { savePhotos, type Photo } from "@/lib/photo";
import type { Plot } from "@/types";
import { saveFertilizer } from "./actions";
import type { LogWithPhotos } from "./queries";

const formulas = ["20-8-20", "20-10-12", "30-5-18", "29-5-18", "15-15-15", "46-0-0", "ปุ๋ยอินทรีย์", "ปุ๋ยหมัก"];
const remindMonths = [3, 4, 6, 12];
const MAX_PHOTOS = 4;

// ใช้ทั้งจดใหม่และแก้ไข (ส่ง log มา)
export function FertilizerForm({ plots, isOwner, today, log }: { plots: Pick<Plot, "id" | "name">[]; isOwner: boolean; today: string; log?: LogWithPhotos }) {
  const [photos, setPhotos] = useState<Photo[]>(log?.photos ?? []);
  const listId = useId();
  const remind = log ? remindMonths.find((n) => addMonths(log.applied_on, n) === log.next_due_on) ?? "" : 6;

  async function submit(prev: ActionState, form: FormData): Promise<ActionState> {
    if (!isOwner && !photos.length) return { error: "แนบรูปการใส่ปุ๋ยอย่างน้อย 1 รูป" };
    const result = await savePhotos("fertilizer", String(form.get("plot_id")), photos, (paths) => {
      form.set("photos", paths);
      return saveFertilizer(prev, form);
    });
    if (result.ok && !log) setPhotos([]);
    return result;
  }

  return (
    <ActionForm action={submit} submit={log ? "บันทึกการแก้ไข" : "บันทึกการใส่ปุ๋ย"} hidden={{ id: log?.id }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="แปลง">
          <select className="field" name="plot_id" defaultValue={log?.plot_id} required>{plots.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </Field>
        <Field label="วันที่ใส่"><input className="field" name="applied_on" type="date" defaultValue={log?.applied_on ?? today} max={today} required /></Field>
        <Field label="สูตรปุ๋ย">
          <input className="field" name="formula" list={listId} maxLength={80} defaultValue={log?.formula} placeholder="เช่น 20-8-20" autoComplete="off" required />
        </Field>
        <Field label="ปริมาณรวม (กก.)" hint="1 กระสอบ = 50 กก."><input className="field" name="amount_kg" type="number" step="0.01" min="0.01" inputMode="decimal" defaultValue={log?.amount_kg} required /></Field>
        {isOwner && (
          <Field label="ค่าปุ๋ย (บาท)" hint="ไม่บังคับ ใส่แล้วลงเป็นรายจ่ายให้เอง ไม่ต้องจดซ้ำ"><input className="field" name="cost" type="number" step="0.01" min="0.01" inputMode="decimal" defaultValue={log?.expense?.amount} /></Field>
        )}
        <Field label="เตือนรอบถัดไป">
          <select className="field" name="remind_months" defaultValue={remind}>
            <option value="">ไม่ต้องเตือน</option>
            {remindMonths.map((n) => <option key={n} value={n}>อีก {n} เดือน</option>)}
          </select>
        </Field>
      </div>
      <fieldset>
        <legend className="mb-2 font-semibold">รูปการใส่ปุ๋ย <span className="font-normal text-muted">{isOwner ? "ไม่แนบก็ได้" : "แนบอย่างน้อย 1 รูป"}</span></legend>
        <PhotoPicker photos={photos} max={MAX_PHOTOS} onChange={setPhotos} />
      </fieldset>
      <Field label="หมายเหตุ"><input className="field" name="note" maxLength={500} defaultValue={log?.note ?? ""} /></Field>
      <datalist id={listId}>{formulas.map((f) => <option key={f} value={f} />)}</datalist>
    </ActionForm>
  );
}
