import { Badge, Dotted } from "@/components/ui";
import { productLabel, slipLabel } from "@/config/labels";
import { baht, num, thaiDate } from "@/lib/format";
import type { Role } from "@/types";
import type { SlipWithPhoto } from "./queries";
import { SlipActions } from "./slip-actions";
import type { SlipEdit } from "./slip-form";

export function SlipList({ slips, role, edit }: { slips: SlipWithPhoto[]; role: Role; edit?: SlipEdit }) {
  return (
    <ul className="space-y-3 lg:hidden">
      {slips.map((s) => (
        <li key={s.id} className="flex flex-wrap items-start gap-4 rounded-3xl bg-white p-5 shadow-soft">
          <div className="min-w-60 flex-1 wrap-anywhere">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              {thaiDate(s.sold_on)} · {s.plot.name}
              <Badge tone={s.status === "confirmed" ? "good" : "warn"}>{slipLabel[s.status]}</Badge>
            </p>
            <p><Dotted text={`${productLabel[s.product]} ${num(s.net_kg, "กก.")}${s.drc_pct ? ` · DRC ${num(s.drc_pct)}%` : ""} · ${num(s.price_per_kg, "บาท/กก.")}`} /></p>
            <p className="text-muted">
              <Dotted text={`${s.agreement?.tapper.full_name ?? "เจ้าของกรีดเอง"}${Number(s.tapper_amount) > 0 ? ` · ส่วนคนกรีด ${baht(s.tapper_amount)} · ส่วนเจ้าของ ${baht(s.owner_amount)}` : ""}`} />
            </p>
            {s.note && <p className="text-muted">{s.note}</p>}
            {s.photo_url && <a className="font-semibold text-brand underline" href={s.photo_url} target="_blank" rel="noreferrer">ดูรูปใบเสร็จ</a>}
          </div>
          <p className="text-xl font-bold tabular-nums">{baht(s.total_amount)}</p>
          <div className="w-full empty:hidden"><SlipActions slip={s} role={role} edit={edit} /></div>
        </li>
      ))}
    </ul>
  );
}
