import { DataTable } from "@/components/data-table";
import { productLabel } from "@/config/labels";
import { baht, num, thaiDate } from "@/lib/format";
import type { Round } from "./summary";

// น้ำยางสดคิดเป็นเนื้อยางแห้งแล้ว ไม่ใช่น้ำหนักน้ำยาง
const Kg = ({ round: r }: { round: Round }) => <>{r.product === "latex" && <span className="font-normal text-muted">แห้ง </span>}<strong>{num(r.kg, "กก.")}</strong></>;
const perDay = (r: Round) => (r.days ? num(Math.round((r.kg / r.days) * 100) / 100, "กก.") : "-");

export function RoundList({ rounds }: { rounds: Round[] }) {
  return (
    <>
      <DataTable rows={rounds} columns={[
        { head: "วันที่ขาย", cell: (r) => <span className="whitespace-nowrap">{thaiDate(r.sold_on)}</span> },
        { head: "แปลง", cell: (r) => <strong>{r.plot_name}</strong> },
        { head: "ผลผลิต", cell: (r) => productLabel[r.product] },
        { head: "วันกรีด", right: true, cell: (r) => (r.days ? `${r.days} วัน` : "-") },
        { head: "ได้ยาง", right: true, cell: (r) => <Kg round={r} /> },
        { head: "เฉลี่ยต่อวันกรีด", right: true, wide: true, cell: perDay },
        { head: "ยอดเงิน", right: true, cell: (r) => baht(r.amount) },
      ]} />
      <ul className="divide-y divide-line lg:hidden">
        {rounds.map((r) => (
          <li key={r.id} className="py-3 first:pt-0 last:pb-0">
            <p className="flex justify-between gap-3">
              <span><strong>{thaiDate(r.sold_on)}</strong>{r.days > 0 && <span className="text-muted"> กรีด {r.days} วัน</span>}</span>
              <span className="whitespace-nowrap tabular-nums"><Kg round={r} /></span>
            </p>
            <p className="flex justify-between gap-3 text-sm text-muted">
              <span className="min-w-0 wrap-anywhere">{r.plot_name} · {productLabel[r.product]}</span>
              <span className="whitespace-nowrap tabular-nums">{baht(r.amount)}</span>
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
