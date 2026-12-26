import { HandCoins } from "lucide-react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PhotoButton } from "@/components/photo-button";
import { Badge, Card, Dotted, Empty, Figures, MonthPicker, PageHeader } from "@/components/ui";
import { agreementLabel, payrollLabel, productLabel } from "@/config/labels";
import { getFarm } from "@/features/admin/farm";
import { Entries, expenseIcon } from "@/features/expenses/entries";
import { SlipList } from "@/features/slips/slip-list";
import { SlipTable } from "@/features/slips/slip-table";
import { agreementTerms, baht, dateList, monthInfo, num, thaiDate } from "@/lib/format";
import type { TappingDay } from "@/types";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ month?: string }> };

// สวนหนึ่งสวนแบบดูอย่างเดียว ให้ผู้ดูแลระบบช่วยไล่ดูเวลาเจ้าของหรือคนกรีดติดปัญหา
export default async function FarmPage({ params, searchParams }: Props) {
  const [{ id }, { month }] = await Promise.all([params, searchParams]);
  const m = monthInfo(month);
  const farm = z.uuid().safeParse(id).success ? await getFarm(id, m) : null;
  if (!farm) notFound();
  const { owner, plots, agreements, slips, incomes, expenses, payrolls, logs, days, income, wages, expense } = farm;
  const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");
  const place = (plot: { name: string } | null) => plot?.name ?? "ส่วนกลาง";

  return (
    <div className="space-y-4">
      <PageHeader title={owner.farm_name || `สวนของ${owner.full_name}`} detail><MonthPicker path={`/admin/farms/${id}`} month={m.month} /></PageHeader>
      <p className="text-muted wrap-anywhere">{owner.full_name} {owner.phone} · หน้านี้ดูได้อย่างเดียว ถ้าต้องแก้ให้เจ้าของสวนแก้ในบัญชีของตัวเอง</p>
      <Card>
        <Figures items={[
          { label: "รายรับ", value: baht(income) }, { label: "ค่าจ้างคนกรีด", value: baht(wages) },
          { label: "รายจ่าย", value: baht(expense) }, { label: "เหลือเดือนนี้", value: baht(income - wages - expense) },
        ]} />
      </Card>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Card title="ใบค่าจ้าง">
          {!payrolls.length && <Empty>ไม่มีใบค่าจ้างที่คาบเกี่ยวเดือนนี้</Empty>}
          <ul className="divide-y divide-line">
            {payrolls.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <div className="min-w-48 flex-1">
                  <p className="font-semibold wrap-anywhere">{p.agreement.tapper.full_name} · {p.agreement.plot.name}</p>
                  <p className="text-sm text-muted">{thaiDate(p.period_start)} ถึง {thaiDate(p.period_end)}{Number(p.advance_deducted) > 0 && ` · หักเงินเบิก ${baht(p.advance_deducted)}`}</p>
                  <PhotoButton title="สลิปโอนเงิน" label="ดูสลิปโอนเงิน" photos={p.photos} />
                </div>
                <Badge tone={p.status === "unpaid" ? "warn" : "good"}>{payrollLabel[p.status]}</Badge>
                <span className="font-bold tabular-nums">{baht(p.net_amount)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="วันกรีด">
          {!plots.length && <Empty>ยังไม่มีแปลง</Empty>}
          <ul className="divide-y divide-line">
            {plots.map((p) => {
              const of = (test: (d: TappingDay) => boolean) => days.filter((d) => d.plot_id === p.id && test(d)).map((d) => d.tap_date);
              const lines: [string, string[]][] = [
                ["กรีดแล้ว", of((d) => d.status === "done")], ["งดกรีด", of((d) => d.status === "skipped")],
                ["ยังไม่จด", of((d) => d.status === "planned")], ["ยังไม่หยอดกรด", of((d) => d.acid_done === false)],
              ];
              return (
                <li key={p.id} className="py-3">
                  <p className="font-semibold wrap-anywhere">{p.name}</p>
                  {lines.map(([label, list]) => list.length > 0 && <p key={label} className="text-sm"><span className="text-muted">{label} {list.length} วัน</span> {dateList(list)}</p>)}
                </li>
              );
            })}
          </ul>
        </Card>
        <Card title="รายรับอื่น">
          {incomes.length ? <Entries side="in" rows={incomes.map((i) => ({ key: i.id, date: i.received_on, icon: HandCoins, title: i.source, detail: join(thaiDate(i.received_on), place(i.plot), i.note), amount: i.amount }))} /> : <Empty>เดือนนี้ไม่มีรายรับอื่น</Empty>}
        </Card>
        <Card title="รายจ่าย">
          {expenses.length ? <Entries side="out" rows={expenses.map((e) => ({ key: e.id, date: e.spent_on, icon: expenseIcon(e.category.name), title: e.category.name, detail: join(thaiDate(e.spent_on), place(e.plot), e.note), amount: e.amount }))} /> : <Empty>เดือนนี้ไม่มีรายจ่าย</Empty>}
        </Card>
        <Card title="ใส่ปุ๋ย">
          {!logs.length && <Empty>เดือนนี้ไม่มีการใส่ปุ๋ย</Empty>}
          <ul className="divide-y divide-line">
            {logs.map((l) => (
              <li key={l.id} className="py-3">
                <p className="font-semibold wrap-anywhere">{l.formula} {num(l.amount_kg, "กก.")}</p>
                <p className="text-sm text-muted wrap-anywhere"><Dotted text={join(thaiDate(l.applied_on), l.plot.name, l.creator && `จดโดย ${l.creator.full_name}`, l.note)} /></p>
                {l.photos.map((p, i) => <a key={p.path} href={p.url} target="_blank" rel="noreferrer" className="mr-4 text-sm font-semibold text-brand underline">รูปที่ {i + 1}</a>)}
              </li>
            ))}
          </ul>
        </Card>
        <Card title="แปลงและคนกรีด">
          {!plots.length && <Empty>ยังไม่มีแปลง</Empty>}
          <ul className="divide-y divide-line">
            {plots.map((p) => (
              <li key={p.id} className="space-y-1 py-3">
                <p className="font-semibold wrap-anywhere">{p.name} <span className="font-normal text-muted">{join(p.product && productLabel[p.product], num(p.area_rai, "ไร่"))}</span></p>
                {agreements.filter((a) => a.plot_id === p.id).map((a) => (
                  <p key={a.id} className="text-sm wrap-anywhere">{a.tapper?.full_name} {a.tapper?.phone} <span className="text-muted">{agreementTerms(a)} · {agreementLabel[a.status]}</span></p>
                ))}
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <h2 className="pt-2 text-lg font-bold">ใบเสร็จการขาย {slips.length} ใบ</h2>
      {slips.length ? <><SlipTable slips={slips} role="admin" /><SlipList slips={slips} role="admin" /></> : <Empty>เดือนนี้ยังไม่มีใบเสร็จการขาย</Empty>}
    </div>
  );
}
