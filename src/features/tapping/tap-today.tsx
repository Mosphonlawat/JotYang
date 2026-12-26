import { ChevronRight } from "lucide-react";
import { Fragment } from "react";
import { ActionForm } from "@/components/action-form";
import Link from "@/components/link";
import { Card } from "@/components/ui";
import { skipReasonLabel } from "@/config/labels";
import { DayOutlook } from "@/features/weather/day-outlook";
import { hasLocation, nextTapDate, type PlotForecast } from "@/features/weather/forecast";
import { addDays, dayMonth, today, weekday } from "@/lib/format";
import type { Plot, TappingDay } from "@/types";
import { recordTapping, skipFromHome } from "./actions";
import { cycleOf } from "./cycle";

type Props = { role: "owner" | "tapper"; plots: Plot[]; days: TappingDay[]; forecasts: Promise<PlotForecast[]> };

const tap = (name: string) => (name.startsWith("แปลง") ? `กรีด${name}` : `กรีด ${name}`);

// การ์ดแรกของหน้าหลัก: วันนี้ต้องกรีดแปลงไหน กดจดได้ทันที
export function TapToday({ role, plots, days, forecasts }: Props) {
  const now = today();
  const list = days.filter((d) => d.tap_date === now);
  const todo = list.filter((d) => d.status === "planned"), recorded = list.filter((d) => d.status !== "planned");
  const coming = days.filter((d) => d.tap_date > now && d.status === "planned");
  const next = coming.filter((d) => d.tap_date === coming[0].tap_date);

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

  const title = todo.length === 1 ? tap(todo[0].plot.name) : todo.length ? `กรีด ${todo.length} แปลง`
    : list.some((d) => d.status === "done") ? "จดครบแล้ว" : list.length ? "งดกรีด" : "ไม่ต้องกรีด";
  const dayLink = (d: TappingDay) => `/${role}/tapping?month=${d.tap_date.slice(0, 7)}&day=${d.tap_date}&plot=${d.plot_id}`;
  const plotOf = (d: TappingDay) => plots.find((p) => p.id === d.plot_id);
  const showRain = (d: TappingDay) => nextTapDate() === now && hasLocation(plotOf(d) ?? plots[0]); // เลยช่วงกรีดของวันนี้แล้วไม่ต้องบอกฝน

  return (
    <section className="card on-brand relative overflow-hidden bg-brand p-5.5 text-white">
      <RubberTree />
      <div className="relative">
        {/* สูงพอให้เห็นถ้วยรับน้ำยางเหนือปุ่ม */}
        <div className="min-h-29 pr-24">
          <p className="text-mist">วันนี้ {weekday(now)} {dayMonth(now)}</p>
          <h2 className="mt-1 text-3xl leading-snug font-bold wrap-anywhere">{title}</h2>
          {todo.length === 1 && showRain(todo[0]) && <DayOutlook forecasts={forecasts} date={now} plotIds={[todo[0].plot_id]} />}
        </div>
        {todo.map((d) => (
          <div key={d.plot_id} className={todo.length > 1 ? "mt-4 border-t border-white/20 pt-3" : ""}>
            {todo.length > 1 && <><p className="text-lg leading-snug font-semibold wrap-anywhere">{d.plot.name}</p>{showRain(d) && <DayOutlook forecasts={forecasts} date={now} plotIds={[d.plot_id]} />}</>}
            {plotOf(d)?.product ? (
              <div className="mt-4 grid grid-cols-2 items-start gap-2.5 *:space-y-2 [&_button]:min-h-14 [&_button]:w-full [&_button]:text-lg">
                <ActionForm action={recordTapping} submit="กรีดแล้ว" tone="gold" hidden={{ plot_id: d.plot_id, date: now, status: "done" }} />
                <ActionForm action={skipFromHome} submit="งดกรีด" tone="ghost" hidden={{ plot_id: d.plot_id, date: now, status: "skipped" }} />
              </div>
            ) : role === "owner" ? <Link className="btn btn-gold mt-3" href={dayLink(d)}>เลือกประเภทยางก่อนจด</Link> : <p className="mt-2 text-mist">รอเจ้าของเลือกประเภทยาง</p>}
          </div>
        ))}
        {recorded.length > 0 && (
          <ul className="mt-4 divide-y divide-white/20 border-t border-white/20">
            {recorded.map((d) => (
              <li key={d.plot_id}>
                <Link href={dayLink(d)} className="flex min-h-13 items-center gap-3 leading-snug">
                  <span className="min-w-0 flex-1 wrap-anywhere">{d.plot.name}</span>
                  <span className="flex shrink-0 items-center gap-1 font-semibold">
                    {d.status === "done" ? "กรีดแล้ว" : `งดกรีด${d.skip_reason ? ` (${skipReasonLabel[d.skip_reason]})` : ""}`}<ChevronRight size={20} aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {!todo.length && next.length > 0 && (
          <p className={list.length ? "border-t border-white/20 pt-3" : "mt-3"}>
            กรีดครั้งต่อไป <strong>{next[0].tap_date === addDays(now, 1) ? "พรุ่งนี้" : dayMonth(next[0].tap_date)}</strong>
            {next.map((d, i) => <Fragment key={d.plot_id}> <span className="inline-block">{d.plot.name}{i < next.length - 1 && ","}</span></Fragment>)}
          </p>
        )}
      </div>
    </section>
  );
}

// ลำต้นยาง รอยกรีด และถ้วยรับน้ำยาง (ไม่มี viewBox ลำต้นจึงยาวตามความสูงการ์ด)
const RubberTree = () => (
  <svg className="absolute top-0 right-3.5 h-full w-24" aria-hidden>
    <rect x="22" width="50" height="100%" fill="#0d7d46" />
    <path d="M27 44 65 64M27 54 65 74M27 64 65 84" stroke="#064626" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M65 84v26" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    <path d="M50 124h30l-4 20a5 5 0 0 1-5 4H59a5 5 0 0 1-5-4z" className="fill-accent" />
    <ellipse cx="65" cy="124" rx="15" ry="4.5" fill="#fff" />
  </svg>
);
