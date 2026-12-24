"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/ui";
import { productLabel } from "@/config/labels";
import { WorkSelect, type WorkOption } from "@/features/agreements/work-select";
import type { ActionState } from "@/lib/action";
import { baht, num } from "@/lib/format";
import { savePhotos, shrinkPhoto } from "@/lib/photo";
import type { WeighSlip } from "@/types";
import { saveSlip } from "./actions";

async function submitSlip(prev: ActionState, form: FormData): Promise<ActionState> {
  const photo = form.get("photo");
  form.delete("photo");
  if (!(photo instanceof File) || photo.size === 0) return saveSlip(prev, form);

  let blob: Blob;
  try {
    blob = await shrinkPhoto(photo);
  } catch {
    return { error: "เปิดรูปนี้ไม่ได้ ลองถ่ายใหม่หรือใช้ไฟล์ JPG" };
  }
  return savePhotos("slips", String(form.get("work")).split(":")[0], [{ blob }], (path) => {
    form.set("photo_path", path);
    return saveSlip(prev, form);
  });
}

export type SlipEdit = { options: WorkOption[]; today: string };

const workValue = (s: WeighSlip) => (s.agreement_id ? `${s.plot_id}:${s.agreement_id}` : s.plot_id);

// ใช้ทั้งจดใบใหม่และแก้ใบเดิม (ส่ง slip มา)
export function SlipForm({ options, today, slip }: SlipEdit & { slip?: WeighSlip }) {
  const text = (n?: number | null) => (n ? String(Number(n)) : "");
  const [v, setV] = useState({
    product: slip?.product ?? "latex", gross_kg: text(slip?.gross_kg), tare_kg: text(slip?.tare_kg), drc_pct: text(slip?.drc_pct), price_per_kg: text(slip?.price_per_kg),
  });
  const bind = (name: keyof typeof v) => ({
    name,
    value: v[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((s) => ({ ...s, [name]: e.target.value })),
  });
  const number = { className: "field", type: "number", step: "0.01", min: "0", inputMode: "decimal" } as const;
  const latex = v.product === "latex";
  const net = Number(v.gross_kg) - Number(v.tare_kg);
  const billable = latex ? (net * Number(v.drc_pct)) / 100 : net;
  const total = billable * Number(v.price_per_kg);
  // คนกรีดของใบนี้อาจเลิกจ้างไปแล้ว ต้องยังเลือกค่าเดิมได้
  const current = slip && { value: workValue(slip), label: `${slip.plot.name} (${slip.agreement?.tapper.full_name ?? "กรีดเอง"})` };
  const choices = current && !options.some((o) => o.value === current.value) ? [current, ...options] : options;

  return (
    <ActionForm
      submit={slip ? "บันทึกการแก้ไข" : "บันทึกใบเสร็จ"}
      hidden={{ id: slip?.id }}
      action={async (prev, form) => {
        const result = await submitSlip(prev, form);
        if (result.ok && !slip) setV((s) => ({ ...s, gross_kg: "", tare_kg: "", drc_pct: "" }));
        return result;
      }}
    >
      {slip?.payroll_id && <p className="rounded-2xl bg-wash p-3">ใบนี้อยู่ในใบค่าจ้างที่ยังไม่จ่าย แก้แล้วยอดค่าจ้างจะเปลี่ยนตามให้เอง</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <WorkSelect options={choices} defaultValue={current?.value} />
        <Field label="วันที่ขาย"><input className="field" type="date" name="sold_on" defaultValue={slip?.sold_on ?? today} max={today} required /></Field>
        <Field label="ผลผลิต">
          <select className="field" {...bind("product")}>{Object.entries(productLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </Field>
        <Field label="ราคาต่อกิโล (บาท)" hint={latex ? "ราคาเนื้อยางแห้ง" : undefined}><input {...number} {...bind("price_per_kg")} required /></Field>
        <Field label="น้ำหนักรวม (กก.)"><input {...number} {...bind("gross_kg")} required /></Field>
        <Field label="หักน้ำหนักภาชนะ (กก.)"><input {...number} {...bind("tare_kg")} /></Field>
        {latex && <Field label="% DRC" hint="เปอร์เซ็นต์เนื้อยางแห้งจากใบเสร็จ"><input {...number} {...bind("drc_pct")} max="100" required /></Field>}
        <Field label="รูปใบเสร็จ" hint={slip?.photo_path ? "มีรูปอยู่แล้ว เลือกใหม่เฉพาะเมื่อต้องการเปลี่ยน" : undefined}><input className="field py-2" type="file" name="photo" accept="image/*" /></Field>
      </div>
      <Field label="หมายเหตุ"><input className="field" name="note" defaultValue={slip?.note ?? ""} /></Field>
      {total > 0 && (
        <p className="rounded-lg bg-wash p-3">
          สุทธิ {num(net, "กก.")}{latex && ` · เนื้อยางแห้ง ${num(billable, "กก.")}`} · ประมาณ <strong>{baht(total)}</strong>
        </p>
      )}
    </ActionForm>
  );
}
