import { DataTable } from "@/components/data-table";
import { baht, num } from "@/lib/format";
import type { PlotRow } from "@/types";

// แต่ละค่าไม่ตัดกลางบรรทัด
const Facts = ({ items }: { items: string[] }) => (
  <p className="flex flex-wrap gap-x-4 text-sm text-muted">{items.map((i) => <span key={i} className="whitespace-nowrap">{i}</span>)}</p>
);

export function PlotList({ plots, tapDays }: { plots: PlotRow[]; tapDays: (plotId: string) => number }) {
  // plot_id ว่าง = ค่าใช้จ่ายส่วนกลาง ไม่ได้เป็นของแปลงไหน
  const rows = plots.map((p) => ({ ...p, id: p.plot_id ?? "shared", days: p.plot_id ? tapDays(p.plot_id) : null }));
  return (
    <>
      <DataTable flat rows={rows} columns={[
        { head: "แปลง", cell: (p) => <strong>{p.plot_name}</strong> },
        { head: "รายรับ", right: true, cell: (p) => num(p.income) },
        { head: "ค่าจ้าง", right: true, cell: (p) => num(p.wages) },
        { head: "รายจ่าย", right: true, cell: (p) => num(p.expense) },
        { head: "กำไร", right: true, cell: (p) => <strong>{num(p.profit)}</strong> },
        { head: "วันกรีด", right: true, cell: (p) => p.days ?? "-" },
        { head: "ผลผลิต (กก.)", right: true, cell: (p) => (p.plot_id ? num(p.kg) : "-") },
        { head: "กก./ไร่", right: true, cell: (p) => (p.kg_per_rai === null ? "-" : num(p.kg_per_rai)) },
      ]} />
      <ul className="divide-y divide-line lg:hidden">
        {rows.map((p) => (
          <li key={p.id} className="space-y-0.5 py-3 first:pt-0 last:pb-0">
            <p className="flex flex-wrap justify-between gap-x-3">
              <strong>{p.plot_name}</strong>
              {p.plot_id ? <strong className="whitespace-nowrap tabular-nums">กำไร {baht(p.profit)}</strong> : <span className="whitespace-nowrap tabular-nums">รายจ่าย {baht(p.expense)}</span>}
            </p>
            {p.plot_id && (
              <>
                <Facts items={[`รายรับ ${num(p.income)}`, `ค่าจ้าง ${num(p.wages)}`, `รายจ่าย ${num(p.expense)}`]} />
                <Facts items={[`กรีด ${p.days} วัน`, `ได้ยาง ${num(p.kg, "กก.")}`, ...(p.kg_per_rai === null ? [] : [num(p.kg_per_rai, "กก./ไร่")])]} />
              </>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
