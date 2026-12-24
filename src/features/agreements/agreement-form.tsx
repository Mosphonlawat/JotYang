"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/ui";
import { createInvite } from "@/features/invites/actions";
import type { Plot } from "@/types";
import { createAgreement } from "./actions";

// ส่ง plotId เมื่อรู้แปลงแล้ว หรือส่ง plots ให้เลือกในฟอร์ม
// by="invite" สร้างโค้ด/QR, by="phone" ส่งข้อตกลงให้คนกรีดที่สมัครแล้วด้วยเบอร์โทร
export function AgreementForm({ plotId, plots, today, by }: { plotId?: string; plots?: Plot[]; today: string; by: "invite" | "phone" }) {
  const [kind, setKind] = useState("share");
  return (
    <ActionForm action={by === "invite" ? createInvite : createAgreement} submit={by === "invite" ? "สร้างลิงก์และ QR" : "ส่งให้คนกรีดตอบรับ"} hidden={{ plot_id: plotId }} keep>
      <div className="grid gap-4 sm:grid-cols-2">
        {plots && (
          <Field label="แปลง">
            <select className="field" name="plot_id" required>{plots.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          </Field>
        )}
        {by === "phone" && (
          <Field label="เบอร์โทรคนกรีด" hint="คนกรีดต้องสมัครสมาชิกด้วยเบอร์นี้ก่อน"><input className="field" name="phone" type="tel" required /></Field>
        )}
        <Field label="รูปแบบค่าจ้าง">
          <select className="field" name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="share">แบ่งเปอร์เซ็นต์</option>
            <option value="daily">รายวัน</option>
          </select>
        </Field>
        <Field label={kind === "share" ? "คนกรีดได้ (%)" : "ค่าจ้างต่อวัน (บาท)"}>
          <input key={kind} className="field" name="rate" type="number" step="0.01" min="0.01" max={kind === "share" ? 100 : undefined} inputMode="decimal" defaultValue={kind === "share" ? 40 : ""} required />
        </Field>
        <Field label="วันเริ่ม"><input className="field" name="start_date" type="date" defaultValue={today} required /></Field>
      </div>
    </ActionForm>
  );
}
