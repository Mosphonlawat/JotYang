import { ActionForm } from "@/components/action-form";
import { DataTable } from "@/components/data-table";
import { PhotoButton } from "@/components/photo-button";
import { SheetButton } from "@/components/sheet-button";
import { Card, Empty, Figures, Fold, PageHeader, Stepper } from "@/components/ui";
import { getAgreements } from "@/features/agreements/queries";
import { workPlots } from "@/features/agreements/work-select";
import { getPlots } from "@/features/plots/queries";
import { requireRole } from "@/lib/auth";
import { baht, num, readYear, thaiDate, today } from "@/lib/format";
import type { FertilizerLog } from "@/types";
import { deleteFertilizer, setFertilizerCost } from "./actions";
import { DueList } from "./due-list";
import { FertilizerForm } from "./fertilizer-form";
import { getDueFertilizer, getFertilizerLogs, type LogWithPhotos } from "./queries";

const perTree = (l: FertilizerLog) => l.plot.tree_count && ` (${num(Number(l.amount_kg) / l.plot.tree_count, "กก./ต้น")})`;

export async function FertilizerView({ role, search }: { role: "owner" | "tapper"; search: Record<string, string | undefined> }) {
  const isOwner = role === "owner";
  const year = readYear(search.year);
  const now = today();
  const work = Promise.all([getPlots(), getAgreements()]).then(([plots, agreements]) => workPlots(role, plots, agreements));
  const [profile, logs, myPlots, due] = await Promise.all([requireRole(role), getFertilizerLogs(year), work, getDueFertilizer(work)]);
  const cost = logs.reduce((t, l) => t + Number(l.expense?.amount ?? 0), 0);

  const who = (l: FertilizerLog) => (l.created_by === profile.id ? "ฉัน" : l.creator?.full_name ?? "คนกรีดอีกคน");
  // เงื่อนไขเดียวกันทั้งแก้และลบ
  const canEdit = (l: FertilizerLog) => isOwner || (l.created_by === profile.id && !l.expense_id && myPlots.some((p) => p.id === l.plot_id));
  const costCell = (l: FertilizerLog) => l.expense ? <strong className="tabular-nums">{baht(l.expense.amount)}</strong> : (
    <ActionForm action={setFertilizerCost} submit="บันทึก" tone="plain" className="compact flex flex-wrap items-center gap-2" hidden={{ id: l.id }}>
      <input className="field min-h-9 w-28 px-3 text-sm" name="cost" type="number" step="0.01" min="0.01" inputMode="decimal" placeholder="ใส่ค่าปุ๋ย" aria-label={`ค่าปุ๋ย ${l.formula} ${thaiDate(l.applied_on)}`} required />
    </ActionForm>
  );
  const formPlots = myPlots.map(({ id, name }) => ({ id, name }));
  const manage = (l: LogWithPhotos) => canEdit(l) && (
    <div className="compact flex gap-2">
      <SheetButton title="แก้บันทึกการใส่ปุ๋ย"><FertilizerForm plots={formPlots} isOwner={isOwner} today={now} log={l} /></SheetButton>
      <ActionForm action={deleteFertilizer} submit="ลบ" tone="danger" className="compact" hidden={{ id: l.id }}
        confirm={l.expense ? "ลบรายการนี้? ค่าปุ๋ยที่ลงไว้ในรายจ่ายจะถูกลบด้วย" : "ลบรายการนี้?"} />
    </div>
  );
  const photoButton = (l: LogWithPhotos) => l.photos.length > 0 && <PhotoButton title={`รูปใส่ปุ๋ย ${l.plot.name} ${thaiDate(l.applied_on)}`} photos={l.photos} />;

  return (
    <div className="space-y-4">
      <PageHeader title="ใส่ปุ๋ย"><div className="max-lg:w-full"><Stepper unit="ปี" prev={`?year=${year - 1}`} next={`?year=${year + 1}`}>ปี {year + 543}</Stepper></div></PageHeader>
      <DueList role={role} due={due} />
      {!myPlots.length ? (
        <Empty>{isOwner ? "เพิ่มแปลงยางก่อนจดการใส่ปุ๋ย" : "ยังไม่มีแปลงที่รับผิดชอบ"}</Empty>
      ) : (
        <Fold key={search.add} title="จดการใส่ปุ๋ย" open={search.add === "1" || !logs.length}>
          <FertilizerForm plots={formPlots} isOwner={isOwner} today={now} />
        </Fold>
      )}
      {!logs.length ? <Empty>ปีนี้ยังไม่มีบันทึกการใส่ปุ๋ย</Empty> : (
        <>
          <Card>
            <Figures items={[
              { label: "ใส่ไปแล้ว", value: `${logs.length} ครั้ง` },
              { label: "ปริมาณรวม", value: num(logs.reduce((t, l) => t + Number(l.amount_kg), 0), "กก.") },
              ...(isOwner ? [{ label: "ค่าปุ๋ยรวม", value: baht(cost) }] : []),
            ]} />
          </Card>
          <DataTable rows={logs} columns={[
            { head: "วันที่", cell: (l) => <span className="whitespace-nowrap">{thaiDate(l.applied_on)}</span> },
            { head: "แปลง", cell: (l) => <strong>{l.plot.name}</strong> },
            { head: "สูตร", cell: (l) => <>{l.formula}{l.note && <span className="block text-muted wrap-anywhere">{l.note}</span>}</> },
            { head: "ปริมาณ", cell: (l) => <>{num(l.amount_kg, "กก.")}<span className="text-muted">{perTree(l)}</span></> },
            { head: "ผู้จด", cell: who, wide: true },
            { head: "รอบถัดไป", cell: (l) => <span className="whitespace-nowrap">{l.next_due_on ? thaiDate(l.next_due_on) : "-"}</span> },
            ...(isOwner ? [{ head: "ค่าปุ๋ย", cell: costCell }] : []),
            { head: "รูป", cell: (l) => photoButton(l) || "-" },
            { head: "จัดการ", cell: manage },
          ]} />
          <ul className="space-y-3 lg:hidden">
            {logs.map((l) => (
              <li key={l.id} className="card space-y-3 p-5">
                <div>
                  <p className="font-semibold">{thaiDate(l.applied_on)} · {l.plot.name}</p>
                  <p className="text-lg"><strong>{l.formula}</strong> {num(l.amount_kg, "กก.")}<span className="text-base text-muted">{perTree(l)}</span></p>
                  <p className="text-sm text-muted">ผู้จด {who(l)}{l.next_due_on && ` · รอบถัดไป ${thaiDate(l.next_due_on)}`}</p>
                  {l.note && <p className="text-muted wrap-anywhere">{l.note}</p>}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 empty:hidden">
                  {photoButton(l)}
                  {isOwner && costCell(l)}
                  {manage(l)}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
