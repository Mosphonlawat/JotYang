"use client";

import { Ban, Check, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Card, MonthPicker, PageHeader } from "@/components/ui";
import { productLabel, tappingLabel } from "@/config/labels";
import { adviceLabel, type Level } from "@/features/weather/advice";
import type { DayForecast } from "@/features/weather/forecast";
import { OutlookIcon } from "@/features/weather/icons";
import { thaiDate, thaiLongDate } from "@/lib/format";
import type { TappingDay } from "@/types";
import { cycleText } from "./cycle";
import { CycleForm } from "./cycle-form";
import { DayEditor, type CalendarPlot } from "./day-editor";
import { AcidMark, dayLook } from "./marks";

const weekdays = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const wide = () => window.matchMedia("(min-width: 80rem)").matches; // จอคอมมีแผงด้านขวา ไม่ต้องเปิดหน้าต่าง

type Weather = Record<string, Record<string, DayForecast>>; // พยากรณ์ของแต่ละแปลง
type Props = {
  role: "owner" | "tapper";
  me: string;
  now: string;
  month: { month: string; days: number; startWeekday: number };
  start: { date: string; plotId: string; open: boolean }; // วันและแปลงที่เลือกไว้ตอนเปิดหน้า open = มาจากลิงก์ที่ระบุวัน ให้เปิดหน้าต่างเลย
  entries: TappingDay[];
  plots: CalendarPlot[];
  weather: Promise<Weather>; // ขึ้นตามมาทีหลัง ปฏิทินไม่ต้องรอ
  children?: React.ReactNode;
};

// หนึ่งแปลงหนึ่งปฏิทิน เจ้าของกับคนกรีดเห็นหน้าเดียวกัน
export function TapCalendar({ role, me, now, month, start, entries, plots, weather, children }: Props) {
  const [date, setDate] = useState(start.date);
  const [plotId, setPlotId] = useState(start.plotId);
  const [open, setOpen] = useState(start.open);
  const sheet = useRef<HTMLDialogElement>(null);
  const plot = plots.find((p) => p.id === plotId) ?? plots[0];
  const list = entries.filter((e) => e.plot_id === plot.id);
  const [forecasts, setForecasts] = useState<Weather>({});
  const forecast = forecasts[plot.id] ?? {};

  useEffect(() => {
    let here = true;
    weather.then((w) => here && setForecasts(w));
    return () => { here = false; };
  }, [weather]);

  useEffect(() => {
    if (start.open && !wide()) sheet.current?.showModal();
  }, [start.open]);

  const pick = (d: string) => {
    setDate(d);
    if (wide()) return;
    setOpen(true);
    sheet.current?.showModal();
  };

  const chooser = plots.length > 1 && (
    <div className="rail -mx-5 scroll-px-5 px-5" role="group" aria-label="เลือกแปลง">
      {plots.map((p) => {
        const status = entries.find((e) => e.plot_id === p.id && e.tap_date === date)?.status;
        return (
          <button key={p.id} type="button" aria-pressed={p.id === plot.id} onClick={() => setPlotId(p.id)}
            className={`flex min-h-14 shrink-0 snap-start items-center gap-2 rounded-2xl border-2 px-4 text-left leading-tight ${p.id === plot.id ? "border-brand bg-wash" : "border-line bg-white"}`}>
            <span><span className="block font-semibold">{p.name}</span><span className="text-sm text-muted">{p.leftOn ? "เลิกงานแล้ว" : p.product ? productLabel[p.product] : "ยังไม่เลือกประเภท"}</span></span>
            {status === "done" && <Check size={18} className="text-brand" aria-label="กรีดแล้ว" />}
            {status === "skipped" && <Ban size={18} className="text-muted" aria-label="งดกรีด" />}
          </button>
        );
      })}
    </div>
  );
  const plotName = <p className="wrap-anywhere"><strong>{plot.name}</strong>{plot.product && <span className="text-muted"> {productLabel[plot.product]}</span>}</p>;
  const editor = (
    <DayEditor key={`${date}:${plot.id}:${plot.product}`} role={role} me={me} now={now} date={date} plot={plot}
      entry={list.find((e) => e.tap_date === date)} weather={forecast[date]} />
  );
  const count = (test: (e: TappingDay) => boolean) => list.filter(test).length;

  return (
    <>
      <PageHeader title="วันกรีด"><MonthPicker path={`/${role}/tapping`} month={month.month} query={plots.length > 1 ? `&plot=${plot.id}` : ""} /></PageHeader>
      <div className="grid items-start gap-4 xl:grid-cols-[3fr_2fr]">
        <Card>
          {chooser && <div className="mb-4">{chooser}</div>}
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {weekdays.map((w) => <span key={w} className="text-sm text-muted">{w}</span>)}
            {Array.from({ length: month.days }, (_, i) => {
              const d = `${month.month}-${String(i + 1).padStart(2, "0")}`;
              const entry = list.find((e) => e.tap_date === d);
              const status = entry?.status ?? "none", acid = entry?.acid_done ?? null;
              const outlook = status === "done" ? null : forecast[d]?.tapping;
              const label = [thaiDate(d), status !== "none" && tappingLabel[status], acid !== null && (acid ? "หยอดกรดแล้ว" : "ยังไม่หยอดกรด"), outlook && `พยากรณ์ ${adviceLabel[outlook.level]}`];
              return (
                <button key={d} type="button" onClick={() => pick(d)} aria-label={label.filter(Boolean).join(" ")} aria-current={d === date ? "date" : undefined}
                  style={i === 0 ? { gridColumnStart: month.startWeekday + 1 } : undefined}
                  className={`flex h-15 flex-col items-center justify-center gap-0.5 rounded-2xl leading-tight ${dayLook[status]} ${d === date ? "ring-3 ring-ink ring-offset-1" : ""}`}>
                  <span className={d === now ? "underline decoration-2 underline-offset-4" : ""}>{i + 1}</span>
                  {acid !== null ? <AcidMark done={acid} /> : outlook && <OutlookIcon level={outlook.level} />}
                </button>
              );
            })}
          </div>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {(["done", "planned", "skipped"] as const).map((s) => (
              <li key={s} className="flex items-center gap-2">
                <span className={`inline-block size-5.5 rounded-md ${dayLook[s]}`} aria-hidden />{tappingLabel[s]} {count((e) => e.status === s)} วัน
              </li>
            ))}
            {plot.product && plot.product !== "latex" && [true, false].map((done) => (
              <li key={String(done)} className="flex items-center gap-2">
                <span className="flex size-5.5 items-center justify-center rounded-md bg-brand text-white" aria-hidden><AcidMark done={done} /></span>{done ? "หยอดกรดแล้ว" : "ยังไม่หยอดกรด"} {count((e) => e.acid_done === done)} วัน
              </li>
            ))}
          </ul>
          {plot.cycle && (
            <p className="mt-3 border-t border-line pt-3 text-sm">
              <strong>รอบกรีด</strong> {cycleText(plot.cycle)} ตั้งแต่ {thaiDate(plot.cycle.start)}{plot.cycle.end && ` ถึง ${thaiDate(plot.cycle.end)}`}
            </p>
          )}
          {Object.values(forecast).some((f) => f.tapping) && (
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-3 text-sm">
              <span className="text-muted">พยากรณ์ 7 วัน</span>
              {(Object.keys(adviceLabel) as Level[]).map((l) => <span key={l} className="flex items-center gap-1.5"><OutlookIcon level={l} />{adviceLabel[l]}</span>)}
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card title={thaiLongDate(date)} className="hidden space-y-4 xl:block">{plotName}{editor}</Card>
          {role === "owner" && <CycleForm key={plot.id} plotId={plot.id} plotName={plot.name} cycle={plot.cycle} now={now} />}
          {children}
        </div>

        <dialog ref={sheet} aria-label={`จดวันกรีด ${thaiLongDate(date)}`} onClose={() => setOpen(false)} onClick={(e) => e.target === e.currentTarget && sheet.current?.close()}
          className="sheet xl:hidden">
          <div className="space-y-4 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg leading-snug font-bold">{thaiLongDate(date)}</h2>
              <button type="button" aria-label="ปิด" onClick={() => sheet.current?.close()} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-paper"><X size={22} aria-hidden /></button>
            </div>
            {open && <>{chooser || plotName}{editor}</>}
          </div>
        </dialog>
      </div>
    </>
  );
}
