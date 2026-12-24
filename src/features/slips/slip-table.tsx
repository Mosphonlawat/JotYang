import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui";
import { productLabel, slipLabel } from "@/config/labels";
import { baht, num, thaiDate } from "@/lib/format";
import type { Role } from "@/types";
import type { SlipWithPhoto } from "./queries";
import { SlipActions } from "./slip-actions";
import type { SlipEdit } from "./slip-form";

export function SlipTable({ slips, role, edit }: { slips: SlipWithPhoto[]; role: Role; edit?: SlipEdit }) {
  return (
    <DataTable rows={slips} columns={[
      { head: "วันที่", cell: (s) => <span className="whitespace-nowrap">{thaiDate(s.sold_on)}</span> },
      { head: "แปลง / คนกรีด", cell: (s) => <><strong className="block">{s.plot.name}</strong><span className="text-muted">{s.agreement?.tapper.full_name ?? "กรีดเอง"}</span></> },
      { head: "ผลผลิต", cell: (s) => <>{productLabel[s.product]}{s.drc_pct && <span className="block text-muted">DRC {num(s.drc_pct)}%</span>}</> },
      { head: "สุทธิ (กก.)", right: true, cell: (s) => num(s.net_kg) },
      { head: "ราคา/กก.", right: true, wide: true, cell: (s) => num(s.price_per_kg) },
      { head: "ยอดเงิน", right: true, cell: (s) => <strong>{baht(s.total_amount)}</strong> },
      { head: "ส่วนคนกรีด", right: true, wide: true, cell: (s) => baht(s.tapper_amount) },
      {
        head: "สถานะ", cell: (s) => (
          <>
            <Badge tone={s.status === "confirmed" ? "good" : "warn"}>{slipLabel[s.status]}</Badge>
            {s.photo_url && <a className="mt-1 block font-semibold text-brand underline" href={s.photo_url} target="_blank" rel="noreferrer">ดูรูป</a>}
          </>
        ),
      },
      { head: role === "admin" ? "ค่าจ้าง" : "จัดการ", cell: (s) => <SlipActions slip={s} role={role} edit={edit} compact /> },
    ]} />
  );
}
