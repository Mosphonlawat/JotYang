import { BellRing, Check, ChevronRight } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import Link from "@/components/link";
import { Card } from "@/components/ui";
import { productLabel, skipReasonLabel } from "@/config/labels";
import { DayOutlook } from "@/features/weather/day-outlook";
import type { PlotForecast } from "@/features/weather/forecast";
import { addDays, dayMonth, today } from "@/lib/format";
import type { Plot, TappingDay } from "@/types";
import { recordTapping, skipFromHome } from "./actions";
import { cycleOf } from "./cycle";

type Props = { role: "owner" | "tapper"; plots: Plot[]; days: TappingDay[]; forecasts: Promise<PlotForecast[]> };

// การ์ดแรกของหน้าหลัก: วันนี้ต้องกรีดแปลงไหน กดจดได้ทันที
export function TapToday({ role, plots, days, forecasts }: Props) {
  const now = today();
  const list = days.filter((d) => d.tap_date === now);
  const todo = list.filter((d) => d.status === "planned");
  const coming = days.filter((d) => d.tap_date > now && d.status === "planned");
  const next = coming.filter((d) => d.tap_date === coming[0].tap_date);
  const dayLink = (d: TappingDay) => `/${role}/tapping?month=${d.tap_date.slice(0, 7)}&day=${d.tap_date}&plot=${d.plot_id}`;
  const nextLine = next.length > 0 && (
    <p>
      กรีดครั้งต่อไป <strong>{next[0].tap_date === addDays(now, 1) ? "พรุ่งนี้" : dayMonth(next[0].tap_date)}</strong>{" "}
      {next.map((d, i) => <span key={d.plot_id}><span className="inline-block">{d.plot.name}</span>{i < next.length - 1 && ", "}</span>)}
    </p>
  );

  if (!list.length && !next.length) {
    if (plots.some(cycleOf)) return null; // มีรอบแล้วแต่ช่วงนี้หยุดกรีด
    return (
      <Card title="วันไหนต้องกรีดแปลงไหน">
        {role === "tapper" ? <p className="text-muted">เจ้าของสวนยังไม่ได้ตั้งรอบกรีด</p> : (
          <>
            <p className="mb-4">ตั้งรอบกรีดก่อน เช่น กรีด 2 วัน เว้น 1 วัน แล้วหน้านี้จะบอกทุกเช้าว่าต้องกรีดแปลงไหน</p>
            <Link className="btn btn-primary" href="/owner/tapping">ตั้งรอบกรีด</Link>
          </>
        )}
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex items-center gap-3">
        <span className={`flex size-12 shrink-0 items-center justify-center rounded-full ${todo.length ? "bg-brand text-white" : "bg-wash text-brand"}`}>
          {todo.length || !list.length ? <BellRing size={24} aria-hidden /> : <Check size={26} strokeWidth={2.6} aria-hidden />}
        </span>
        <h2 className="text-xl leading-snug font-bold">
          {todo.length === 1 ? `วันนี้ต้องกรีด ${todo[0].plot.name}` : todo.length ? `วันนี้ต้องกรีด ${todo.length} แปลง` : list.some((d) => d.status === "done") ? "วันนี้จดครบแล้ว" : list.length ? "วันนี้งดกรีด" : "วันนี้ไม่ต้องกรีด"}
        </h2>
      </div>
      {list.length > 0 && (
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {list.map((d) => {
            const plot = plots.find((p) => p.id === d.plot_id);
            return (
              <li key={d.plot_id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 py-3.5">
                <span className="min-w-36 flex-1 leading-snug">
                  <span className="block text-lg font-bold">{d.plot.name}</span>
                  <span className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
                    {plot?.product && productLabel[plot.product]}
                    {d.status === "planned" && <DayOutlook forecasts={forecasts} date={now} plotIds={[d.plot_id]} words className="flex items-center gap-1" />}
                  </span>
                </span>
                {d.status === "planned" && !plot?.product ? (
                  role === "owner" ? <Link className="btn btn-primary" href={dayLink(d)}>เลือกประเภทยางก่อนจด</Link> : <span className="text-sm text-muted">รอเจ้าของเลือกประเภทยาง</span>
                ) : d.status === "planned" ? (
                  <span className="flex flex-wrap items-start gap-2">
                    <ActionForm action={recordTapping} submit="กรีดแล้ว" className="space-y-2" hidden={{ plot_id: d.plot_id, date: now, status: "done" }} />
                    <ActionForm action={skipFromHome} submit="งดกรีด" tone="plain" className="space-y-2" hidden={{ plot_id: d.plot_id, date: now, status: "skipped" }} />
                  </span>
                ) : (
                  <Link href={dayLink(d)} className="flex min-h-11 items-center gap-1 font-semibold text-brand-dark">
                    {d.status === "done" ? "กรีดแล้ว" : `งดกรีด${d.skip_reason ? ` (${skipReasonLabel[d.skip_reason]})` : ""}`}<ChevronRight size={20} aria-hidden />
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {nextLine && <div className={list.length ? "border-t border-line pt-3" : "mt-3"}>{nextLine}</div>}
    </Card>
  );
}
