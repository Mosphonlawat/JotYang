"use client";

import { ActionForm } from "@/components/action-form";
import { Field, Fold } from "@/components/ui";
import { setCycle, stopCycle } from "./actions";
import type { Cycle } from "./cycle";

// เจ้าของตั้งรอบครั้งเดียว ระบบวางวันกรีดต่อให้เรื่อย ๆ
export function CycleForm({ plotId, plotName, cycle, now }: { plotId: string; plotName: string; cycle: Cycle | null; now: string }) {
  const running = cycle && (!cycle.end || cycle.end >= now);
  return (
    <Fold title={running ? "เปลี่ยนรอบกรีด" : "ตั้งรอบกรีด"}>
      <ActionForm action={setCycle} submit="ใช้รอบนี้" keep hidden={{ plot_id: plotId }}>
        <p>ตั้งครั้งเดียว ระบบวางวันกรีดของ<strong className="inline-block wrap-anywhere">{plotName}</strong>ต่อให้เรื่อย ๆ คนกรีดเห็นตารางเดียวกัน</p>
        <div className="grid grid-cols-2 gap-4">
          <Field label="กรีด (วัน)"><input className="field" type="number" inputMode="numeric" name="tap" min="1" max="30" defaultValue={cycle?.tap ?? 2} required /></Field>
          <Field label="เว้น (วัน)"><input className="field" type="number" inputMode="numeric" name="rest" min="0" max="30" defaultValue={cycle?.rest ?? 1} required /></Field>
          <Field label="เริ่มวันที่"><input className="field" type="date" name="start" defaultValue={now} required /></Field>
          <Field label="ถึงวันที่" hint="ไม่ใส่ = วางต่อไปเรื่อย ๆ"><input className="field" type="date" name="end" /></Field>
        </div>
      </ActionForm>
      <div role="status" className="mt-4 border-t border-line pt-4">
        {running ? (
          <ActionForm action={stopCycle} submit="หยุดรอบกรีด" tone="danger" className="space-y-2" hidden={{ plot_id: plotId }} confirm={`หยุดรอบกรีดของ${plotName}ตั้งแต่วันนี้? วันที่จดไว้แล้วไม่หาย`} />
        ) : <p className="text-muted">ตอนนี้ไม่มีรอบกรีด ตารางข้างหน้าจะว่างจนกว่าจะตั้งรอบ</p>}
      </div>
    </Fold>
  );
}
