"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { PhotoPicker } from "@/components/photo-picker";
import type { ActionState } from "@/lib/action";
import { savePhotos, type Photo } from "@/lib/photo";
import { payPayroll, setPayrollPhotos } from "./actions";

type Props = {
  id: string;
  plotId: string;
  net?: number; // ส่งมา = กำลังบันทึกว่าจ่าย ไม่ส่ง = จ่ายไปแล้ว มาแนบหรือแก้สลิปทีหลัง
  saved?: Photo[]; // ไม่ส่ง = ยังไม่ได้รันไฟล์ SQL 013 บันทึกว่าจ่ายได้แต่แนบสลิปไม่ได้
};

export function TransferForm({ id, plotId, net, saved }: Props) {
  const [photos, setPhotos] = useState(saved ?? []);
  const paying = net !== undefined;

  async function submit(prev: ActionState, form: FormData): Promise<ActionState> {
    if (!saved) return payPayroll(prev, form);
    if (!paying && !photos.length && !saved.length) return { error: "เลือกรูปสลิปก่อน" };
    return savePhotos("payroll", plotId, photos, (paths) => {
      form.set("photos", paths);
      return paying ? payPayroll(prev, form) : setPayrollPhotos(prev, form);
    });
  }

  return (
    <ActionForm action={submit} submit={paying ? "บันทึกว่าจ่ายแล้ว" : "บันทึกสลิป"} hidden={{ id, net: net?.toString() }}>
      {saved && (
        <fieldset>
          <legend className="mb-2 font-semibold">รูปสลิปโอนเงิน {paying && <span className="font-normal text-muted">ไม่แนบก็ได้ มาแนบทีหลังก็ได้</span>}</legend>
          <PhotoPicker photos={photos} max={4} onChange={setPhotos} />
        </fieldset>
      )}
    </ActionForm>
  );
}
