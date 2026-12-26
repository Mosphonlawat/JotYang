import { baht, num } from "@/lib/format";
import type { PlotRow } from "@/types";

// แต่ละค่าไม่ตัดกลางบรรทัด
const Facts = ({ items }: { items: string[] }) => (
  <p className="flex flex-wrap gap-x-4 text-sm text-muted">{items.map((i) => <span key={i} className="whitespace-nowrap">{i}</span>)}</p>
);

// plot_id ว่าง = รายการส่วนกลาง ไม่ได้เป็นของแปลงไหน
export function PlotList({ plots, tapDays }: { plots: PlotRow[]; tapDays: (plotId: string) => number }) {
  return (
    <ul className="divide-y divide-line">
      {plots.map((p) => (
        <li key={p.plot_id ?? "shared"} className="space-y-0.5 py-3 first:pt-0 last:pb-0">
          <p className="flex flex-wrap justify-between gap-x-3">
            <span className="wrap-anywhere">{p.plot_name}</span>
            <span className="whitespace-nowrap tabular-nums">{p.plot_id ? `กำไร ${baht(p.profit)}` : `รวม ${baht(p.profit)}`}</span>
          </p>
          <Facts items={[`รายรับ ${num(p.income)}`, ...(p.plot_id ? [`ค่าจ้าง ${num(p.wages)}`] : []), `รายจ่าย ${num(p.expense)}`]} />
          {p.plot_id && <Facts items={[`กรีด ${tapDays(p.plot_id)} วัน`, `ได้ยาง ${num(p.kg, "กก.")}`, ...(p.kg_per_rai === null ? [] : [num(p.kg_per_rai, "กก./ไร่")])]} />}
        </li>
      ))}
    </ul>
  );
}
