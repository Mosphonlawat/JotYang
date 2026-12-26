import { CalendarDays, Droplet, ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import { PhotoButton } from "@/components/photo-button";
import { Tile } from "@/components/tile";
import { Badge, Card, Detail, Dotted, Empty, PageHeader } from "@/components/ui";
import { payrollLabel } from "@/config/labels";
import { getAgreements } from "@/features/agreements/queries";
import { advanceDue, getAdvances, getPayrolls } from "@/features/payroll/queries";
import { sumWages, toWages } from "@/features/payroll/wages";
import { countDates } from "@/features/reports/summary";
import { getSales } from "@/features/slips/queries";
import { getWorkDays } from "@/features/tapping/queries";
import { addMonths, baht, monthInfo, months, num, shortMonths, thaiDate, today, whole } from "@/lib/format";
import { withPhotos } from "@/lib/query";

export const metadata: Metadata = { title: "รายได้" };

const SHOWN = 4; // เดือนก่อนหน้าที่เห็นเลย เก่ากว่านั้นกดดูเพิ่ม

export default async function IncomePage() {
  const now = today(), first = monthInfo().first, from = addMonths(first, -11);
  const [sales, days, agreements, payrolls, advances] = await Promise.all([
    getSales(from, now), getWorkDays(from, now), getAgreements(), getPayrolls().then((list) => withPhotos("payroll", list)), getAdvances(),
  ]);
  const wages = toWages(sales, days);
  const worked = days.filter((d) => d.status === "done" && d.workers.some((w) => w.agreement)); // วันที่ตัวเองมากรีด
  const history = Array.from({ length: 12 }, (_, i) => {
    const month = addMonths(first, -i).slice(0, 7), here = (date: string) => date.startsWith(month);
    const mine = wages.filter((w) => here(w.date)), sold = sales.filter((s) => here(s.sold_on));
    return {
      month, name: months[Number(month.slice(5)) - 1], total: sumWages(mine), waiting: sumWages(mine.filter((w) => !w.paid)),
      days: countDates(worked.filter((d) => here(d.tap_date))), kg: sold.reduce((t, s) => t + Number(s.billable_kg), 0), sales: sold.length,
    };
  });
  const [current, ...before] = history, earlier = before.filter((h) => h.total > 0 || h.days > 0);
  const skipped = days.filter((d) => d.status === "skipped" && d.tap_date >= first && agreements.some((a) => a.plot_id === d.plot_id && a.start_date <= d.tap_date && (!a.end_date || d.tap_date <= a.end_date) && a.status !== "pending" && a.status !== "declined"));
  const paid = current.total - current.waiting, due = advances.reduce((t, a) => t + advanceDue(a), 0);

  const rows = (list: typeof earlier) => (
    <ul className="divide-y divide-line">
      {list.map((h) => (
        <li key={h.month} className="flex min-h-19 items-center gap-3.5 py-2 leading-snug">
          <span className="flex size-12.5 shrink-0 items-center justify-center rounded-full bg-tile text-sm whitespace-nowrap" aria-hidden>{shortMonths[Number(h.month.slice(5)) - 1]}</span>
          <span className="min-w-0 flex-1">{h.name}{!h.month.startsWith(now.slice(0, 4)) && ` ${Number(h.month.slice(0, 4)) + 543}`}<span className="block text-sm text-muted">กรีด {h.days} วัน{h.kg > 0 && ` ${num(h.kg, "กก.")}`}</span></span>
          <span className="text-right tabular-nums">{baht(h.total)}{h.waiting > 0 && <span className="block text-sm text-warn">รอจ่าย {baht(h.waiting)}</span>}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <PageHeader title="รายได้" />
      <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-2">
        <div className="space-y-3.5">
          <section className="card relative bg-brand p-6 text-white">
            <span className="notch size-17.5"><a href="#payslips" aria-label="ไปที่ใบสรุปค่าจ้าง" title="ไปที่ใบสรุปค่าจ้าง" className="ml-auto flex size-14.5 items-center justify-center rounded-full bg-brand text-accent hover:bg-brand-dark"><ReceiptText size={24} aria-hidden /></a></span>
            <h2 className="pr-14 text-mist">ค่าจ้างของฉัน เดือน{current.name}</h2>
            <p className="mt-3 flex flex-wrap items-baseline gap-x-2.5 leading-tight"><strong className="text-5xl leading-tight font-bold tabular-nums">{whole(current.total)}</strong><span className="text-xl text-mist">บาท</span></p>
            {current.waiting > 0 && <p className="mt-2 inline-block rounded-2xl bg-accent px-3.5 py-1 text-sm leading-snug text-ink">รอจ่ายอีก {whole(current.waiting)} บาท</p>}
            {current.total > 0 && (
              <>
                <span className="mt-5 block h-2 overflow-hidden rounded-full bg-[#064626]" aria-hidden><span className="block h-full rounded-full bg-white" style={{ width: `${(paid / current.total) * 100}%` }} /></span>
                <p className="mt-2.5 text-sm text-mist">ได้รับแล้ว {whole(paid)} บาท</p>
              </>
            )}
          </section>
          <div className="grid grid-cols-2 gap-3.5">
            <Tile href="/tapper/tapping" icon={CalendarDays} tone="slate" label="กรีดแล้ว" value={String(current.days)} unit="วัน" sub={`งดกรีด ${countDates(skipped)} วัน`} />
            <Tile href="/tapper/slips" icon={Droplet} label="ได้ยาง" value={whole(current.kg)} unit="กก." sub={`ขาย ${current.sales} ครั้ง`} />
          </div>
          <p className="px-1 text-sm text-muted">ใบเสร็จนับเมื่อเจ้าของสวนยืนยันแล้ว</p>
        </div>
        {earlier.length > 0 && (
          <section>
            <h2 className="text-lg font-semibold">เดือนก่อนหน้า</h2>
            {rows(earlier.slice(0, SHOWN))}
            {earlier.length > SHOWN && <div className="border-t border-line"><Detail title="ดูเดือนที่เก่ากว่า" side={`${earlier.length - SHOWN} เดือน`}>{rows(earlier.slice(SHOWN))}</Detail></div>}
          </section>
        )}
        <div id="payslips" className="scroll-mt-20">
          <Card title="ใบสรุปค่าจ้าง">
            {!payrolls.length && <Empty>ยังไม่มีใบสรุปค่าจ้าง</Empty>}
            <ul className="divide-y divide-line">
              {payrolls.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-48 flex-1">
                    <p className="leading-snug"><Dotted text={`${p.agreement.plot.name} · ${thaiDate(p.period_start)} ถึง ${thaiDate(p.period_end)}`} /></p>
                    <p className="text-sm text-muted">
                      <Dotted text={`กรีด ${p.days_worked} วัน · ก่อนหัก ${baht(Number(p.share_amount) + Number(p.daily_amount))} · หักเงินเบิก ${baht(p.advance_deducted)}`} />
                    </p>
                    <PhotoButton title="สลิปโอนเงิน" label="ดูสลิปโอนเงิน" photos={p.photos} />
                  </div>
                  <Badge tone={p.status === "unpaid" ? "warn" : "good"}>{payrollLabel[p.status]}</Badge>
                  <span className="font-semibold tabular-nums">{baht(p.net_amount)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
        {advances.length > 0 && (
          <Card title={due > 0 ? `เงินเบิกล่วงหน้า ค้างหัก ${baht(due)}` : "เงินเบิกล่วงหน้า"}>
            <ul className="divide-y divide-line">
              {advances.map((a) => (
                <li key={a.id} className="flex flex-wrap justify-between gap-3 py-3">
                  <span className="min-w-0 wrap-anywhere">{thaiDate(a.paid_on)} · {baht(a.amount)}{a.note && ` · ${a.note}`}</span>
                  <span>{advanceDue(a) > 0 ? `ค้างหัก ${baht(advanceDue(a))}` : "หักครบแล้ว"}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
