import { Field } from "@/components/ui";
import type { Agreement, Plot, Role } from "@/types";

export type WorkOption = { value: string; label: string };

// แปลงที่ทำงานอยู่ตอนนี้: เจ้าของ = ทุกแปลงของตัวเอง, คนกรีด = เฉพาะแปลงที่ข้อตกลงยังใช้งาน
export const workPlots = (role: Role, plots: Plot[], agreements: Agreement[]) =>
  role === "owner" ? plots : plots.filter((p) => agreements.some((a) => a.status === "active" && a.plot_id === p.id));

// แปลงที่คนกรีดเลิกงานแล้ว ดูช่วงที่เคยทำได้อย่างเดียว
export const pastPlots = (plots: Plot[], agreements: Agreement[]) => {
  const now = workPlots("tapper", plots, agreements);
  return plots.filter((p) => !now.includes(p) && agreements.some((a) => a.status === "ended" && a.plot_id === p.id));
};

// ตัวเลือก "แปลง + คนกรีด" ค่าคือ plotId หรือ plotId:agreementId
export function workOptions(role: Role, plots: Plot[], agreements: Agreement[]): WorkOption[] {
  const active = agreements.filter((a) => a.status === "active");
  if (role === "tapper") return active.map((a) => ({ value: `${a.plot_id}:${a.id}`, label: a.plot.name }));
  return plots.flatMap((p) => [
    ...active.filter((a) => a.plot_id === p.id).map((a) => ({ value: `${p.id}:${a.id}`, label: `${p.name} (${a.tapper?.full_name})` })),
    { value: p.id, label: `${p.name} (กรีดเอง)` },
  ]);
}

export function WorkSelect({ options, defaultValue }: { options: WorkOption[]; defaultValue?: string }) {
  return (
    <Field label="แปลง">
      <select className="field" name="work" defaultValue={defaultValue} required>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}
