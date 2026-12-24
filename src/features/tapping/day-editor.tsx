"use client";

import { Ban, CalendarPlus, Check, LoaderCircle, type LucideIcon } from "lucide-react";
import { startTransition, useActionState, useEffect, useState } from "react";
import { Badge } from "@/components/ui";
import { plotProducts, productLabel, skipReasonLabel } from "@/config/labels";
import { isPaid } from "@/features/payroll/is-paid";
import { setPlotProduct } from "@/features/plots/actions";
import { adviceLabel, adviceReason, adviceTone, weatherLabel } from "@/features/weather/advice";
import type { DayForecast } from "@/features/weather/forecast";
import { WeatherIcon } from "@/features/weather/icons";
import type { ActionState } from "@/lib/action";
import { dateList, thaiDate, whenText } from "@/lib/format";
import { keepOnFail } from "@/lib/send";
import type { PlotPerson, ProductType, SkipReason, TappingDay } from "@/types";
import { clearTapping, planDay, recordTapping, setAcid, setTappingNote, setWorker } from "./actions";
import { cycleDays, nextTapDays, type Cycle } from "./cycle";

export type CalendarPlot = {
  id: string;
  name: string;
  product?: ProductType | null; // ไม่มีช่องนี้ = ยังไม่ได้รันไฟล์ SQL 007
  cycle?: Cycle | null; // ไม่มีช่องนี้ = ยังไม่ได้รันไฟล์ SQL 008
  shifted: string[]; // วันที่งดแล้วเลื่อนรอบ
  people: PlotPerson[];
  editableFrom: string | null; // คนกรีดจดได้ตั้งแต่วันที่เริ่มงาน ว่าง = จดได้ทุกวัน
  leftOn: string | null; // วันที่คนกรีดเลิกงานแปลงนี้ มีค่า = ดูได้อย่างเดียว
};

type Props = {
  role: "owner" | "tapper";
  me: string;
  now: string;
  date: string;
  plot: CalendarPlot;
  entry?: TappingDay;
  weather?: DayForecast;
};

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;
type Job = { key: string; action: Action; fields: Record<string, string | null | undefined> };

// ช่องบันทึกของหนึ่งวันหนึ่งแปลง ใช้ร่วมกันทั้งเจ้าของและคนกรีด กดแล้วบันทึกทันที กดผิดก็กดใหม่ได้
export function DayEditor({ role, me, now, date, plot, entry, weather }: Props) {
  const [state, run, pending] = useActionState(keepOnFail(async (_: ActionState, job: Job) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(job.fields)) if (value != null) form.set(name, value);
    return job.action({}, form);
  }), {});
  const [pressed, setPressed] = useState("");
  const [old, setOld] = useState<ActionState>(); // ข้อความ "จดแล้ว" แสดงครู่เดียว เพราะอีกฝ่ายอาจแก้ต่อขณะเปิดหน้านี้อยู่
  useEffect(() => {
    if (!state.ok) return;
    const timer = setTimeout(() => setOld(state), 4000);
    return () => clearTimeout(timer);
  }, [state]);
  const busy = pending ? pressed : "";
  const send = (key: string, action: Action, fields: Job["fields"]) => {
    setPressed(key);
    startTransition(() => run({ key, action, fields }));
  };

  if (!("product" in plot) || !("cycle" in plot)) {
    const files = "product" in plot ? ["008_shared_calendar.sql"] : ["007_tapping_calendar.sql", "008_shared_calendar.sql"];
    return <p className="rounded-2xl bg-paper p-4">ฐานข้อมูลยังไม่อัปเดต เปิด SQL Editor ของ Supabase แล้วรันไฟล์ <strong className="wrap-anywhere">{files.join(" แล้วตามด้วย ")}</strong> จึงจะจดจากปฏิทินได้</p>;
  }
  const message = (
    <div role="status" className="empty:hidden">
      {!pending && state.error && <p className="font-semibold text-bad">{state.error}</p>}
      {!pending && state.ok && state !== old && <p className="font-semibold text-good">{state.ok}</p>}
    </div>
  );
  if (!plot.product) {
    if (role === "tapper") return <p className="rounded-2xl bg-paper p-4">เจ้าของสวนยังไม่ได้เลือกประเภทยางของ{plot.name} จึงยังจดไม่ได้</p>;
    return (
      <div className="space-y-3">
        <p className="font-semibold">แปลงนี้ทำยางแบบไหน</p>
        <div className="grid grid-cols-2 gap-2">
          {plotProducts.map((p) => <Choice key={p} on={false} busy={busy === p} disabled={pending} onClick={() => send(p, setPlotProduct, { id: plot.id, product: p })}>{productLabel[p]}</Choice>)}
        </div>
        <p className="text-sm text-muted">เลือกครั้งเดียว เปลี่ยนทีหลังได้ที่หน้าแปลงยาง น้ำยางสดจะไม่มีสถานะหยอดกรด</p>
        {message}
      </div>
    );
  }

  const status = entry?.status;
  const future = date > now;
  const tooEarly = plot.editableFrom !== null && date < plot.editableFrom;
  const readOnly = tooEarly || plot.leftOn !== null;
  const paid = entry?.workers?.some(isPaid) ?? false;
  const inPayroll = !paid && entry?.workers?.some((w) => w.payroll_id);
  const target = { plot_id: plot.id, date };
  const skip = (key: string, change: { reason?: string | null; shift?: boolean }) => {
    const { reason = entry?.skip_reason, shift = entry?.shifted } = change;
    send(key, recordTapping, { ...target, status: "skipped", reason, shift: shift ? "yes" : null });
  };
  const recorder = entry?.recorded_by && (entry.recorded_by === me ? "คุณ" : plot.people.find((p) => p.person_id === entry.recorded_by)?.full_name);
  const crew = status === "done" ? crewOn(plot.people, date, entry) : [];
  const others = plot.shifted.filter((d) => d !== date);
  const askShift = status === "skipped" && plot.cycle && plot.cycle.rest > 0 && cycleDays(plot.cycle, others, date, date).length > 0;

  return (
    <div className="space-y-4">
      {weather && (
        <div className="space-y-1 rounded-2xl bg-paper p-3.5">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <WeatherIcon code={weather.code} />{weatherLabel(weather.code)} {weather.min}-{weather.max}°C
            {weather.tapping && <Badge tone={adviceTone[weather.tapping.level]}>{adviceLabel[weather.tapping.level]}</Badge>}
          </p>
          <p className="text-sm text-muted">{weather.tapping ? adviceReason(weather.tapping) : `โอกาสฝนทั้งวัน ${weather.chance}%`}</p>
        </div>
      )}
      {tooEarly && <p className="rounded-2xl bg-paper p-3.5 text-muted">คุณเริ่มงานแปลงนี้ {thaiDate(plot.editableFrom!)} วันก่อนหน้านั้นดูได้อย่างเดียว</p>}
      {plot.leftOn && <p className="rounded-2xl bg-paper p-3.5 text-muted">คุณเลิกงานแปลงนี้ {thaiDate(plot.leftOn)} ดูได้อย่างเดียว</p>}
      {paid && <p className="rounded-2xl bg-paper p-3.5 text-muted">จ่ายค่าจ้างของวันนี้ไปแล้ว เปลี่ยนสถานะกรีดไม่ได้{role === "owner" && " ถ้าต้องแก้ ให้กดยกเลิกการจ่ายที่หน้าค่าจ้างก่อน"}</p>}
      {inPayroll && !readOnly && <p className="rounded-2xl bg-paper p-3.5 text-muted">วันนี้อยู่ในใบค่าจ้างที่ยังไม่จ่าย ถ้าแก้ ยอดค่าจ้างจะเปลี่ยนตาม</p>}

      <fieldset disabled={readOnly} className="space-y-4">
        <div>
          <div className="grid grid-cols-2 gap-3">
            {!future ? (
              <Choice icon={Check} tall on={status === "done"} busy={busy === "done"} disabled={pending || paid} onClick={() => send("done", recordTapping, { ...target, status: "done" })}>กรีดแล้ว</Choice>
            ) : role === "owner" && (
              <Choice icon={CalendarPlus} tall on={status === "planned"} busy={busy === "plan"} disabled={pending || status === "planned"} onClick={() => send("plan", planDay, target)}>{status === "planned" ? "อยู่ในตาราง" : status === "skipped" ? "กลับมากรีด" : "เพิ่มวันกรีด"}</Choice>
            )}
            <Choice icon={Ban} tall look="skip" on={status === "skipped"} busy={busy === "skip"} disabled={pending || paid} onClick={() => skip("skip", {})}>งดกรีด</Choice>
          </div>
          {recorder && <p className="mt-2 text-sm text-muted">จดโดย {recorder}{entry?.recorded_at && ` ${whenText(entry.recorded_at)}`}</p>}
          {status === "planned" && (role === "tapper" || !future) && <p className="mt-2 text-sm text-muted">{future ? "วันนี้อยู่ในตารางกรีด" : "อยู่ในตารางกรีด ยังไม่มีใครจด"}</p>}
        </div>

        {crew.length > 0 && entry?.id && (
          <fieldset>
            <legend className="mb-2 font-semibold">คนกรีด {!readOnly && <span className="font-normal text-muted">ใครไม่มา แตะชื่อเพื่อเอาออก</span>}</legend>
            <div className="flex flex-wrap gap-2">
              {crew.map(({ person: p, on, locked }) => (
                <Chip key={p.agreement_id} on={on} check busy={busy === p.agreement_id} disabled={pending || locked}
                  onClick={() => send(p.agreement_id!, setWorker, { id: entry.id, agreement_id: p.agreement_id, here: on ? "no" : "yes" })}>{p.full_name}</Chip>
              ))}
            </div>
            {!crew.some((c) => c.on) && <p className="mt-2 text-sm text-muted">ไม่มีชื่อคนกรีด นับว่าเจ้าของกรีดเอง</p>}
          </fieldset>
        )}

        {status === "done" && entry?.id && entry.product && entry.product !== "latex" && (
          <fieldset>
            <legend className="mb-2 font-semibold">หยอดกรด</legend>
            <div className="grid grid-cols-2 gap-3">
              <Choice look="wait" on={entry.acid_done === false} busy={busy === "no"} disabled={pending} onClick={() => send("no", setAcid, { ids: entry.id, done: "no" })}>ยังไม่หยอด</Choice>
              <Choice look="good" on={entry.acid_done === true} busy={busy === "yes"} disabled={pending} onClick={() => send("yes", setAcid, { ids: entry.id, done: "yes" })}>หยอดแล้ว</Choice>
            </div>
          </fieldset>
        )}
        {status === "done" && entry?.product && entry.product !== plot.product && !paid && (
          <p className="text-sm">
            วันนี้จดไว้เป็น{productLabel[entry.product]}{" "}
            <button type="button" disabled={pending} className="font-semibold text-brand underline" onClick={() => send("done", recordTapping, { ...target, status: "done" })}>เปลี่ยนเป็น{productLabel[plot.product]}</button>
          </p>
        )}

        {status === "skipped" && (
          <fieldset>
            <legend className="mb-2 font-semibold">เหตุผล {!readOnly && <span className="font-normal text-muted">ไม่เลือกก็ได้</span>}</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(skipReasonLabel) as SkipReason[]).map((r) => (
                <Chip key={r} on={entry?.skip_reason === r} busy={busy === r} disabled={pending} onClick={() => skip(r, { reason: entry?.skip_reason === r ? null : r })}>{skipReasonLabel[r]}</Chip>
              ))}
            </div>
          </fieldset>
        )}
        {askShift && plot.cycle && (
          <fieldset>
            <legend className="mb-2 font-semibold">วันกรีดที่เหลือ</legend>
            <div className="grid grid-cols-2 gap-3">
              {[false, true].map((shift) => (
                <Choice key={String(shift)} look="skip" on={Boolean(entry?.shifted) === shift} busy={busy === String(shift)} disabled={pending} onClick={() => skip(String(shift), { shift })}>
                  <span className="py-2.5 leading-snug">
                    {shift ? "เลื่อนรอบ 1 วัน" : "คงรอบเดิม"}
                    <span className="block text-sm font-normal">กรีด {dateList(nextTapDays(plot.cycle!, shift ? [...others, date] : others, date))}</span>
                  </span>
                </Choice>
              ))}
            </div>
          </fieldset>
        )}

        {message}

        {readOnly && entry?.note && <p className="wrap-anywhere"><strong>หมายเหตุ</strong> {entry.note}</p>}
        {!readOnly && entry?.id && status !== "planned" && (
          <form key={entry.note} className="flex gap-2" onSubmit={(e) => {
            e.preventDefault();
            send("note", setTappingNote, { id: entry.id, note: String(new FormData(e.currentTarget).get("note")) });
          }}>
            <input className="field min-w-0" name="note" defaultValue={entry.note ?? ""} maxLength={500} placeholder="หมายเหตุถึงอีกฝ่าย" aria-label="หมายเหตุ" />
            <button className="btn btn-plain shrink-0" disabled={pending}>บันทึก</button>
          </form>
        )}
        {!readOnly && entry?.id && !paid && (status !== "planned" || role === "owner") && (
          <button type="button" disabled={pending} className="min-h-11 font-semibold text-bad disabled:opacity-60" onClick={() => send("clear", clearTapping, { id: entry.id })}>
            {status === "planned" ? "เอาออกจากตาราง" : "ยกเลิกที่จดไว้"}
          </button>
        )}
      </fieldset>
    </div>
  );
}

// คนที่ข้อตกลงครอบคลุมวันนั้น คนเดียวกันมีฉบับเก่ากับใหม่ชนวันกันได้ ใช้ฉบับที่นับไว้แล้วก่อน ไม่มีก็ฉบับล่าสุด
function crewOn(people: PlotPerson[], date: string, entry?: TappingDay) {
  const list = people
    .filter((p) => p.agreement_id && p.start_date! <= date && (!p.end_date || date <= p.end_date))
    .map((person) => {
      const work = entry?.workers?.find((w) => w.agreement_id === person.agreement_id);
      return { person, on: Boolean(work), locked: Boolean(work && isPaid(work)) };
    })
    .sort((a, b) => Number(b.on) - Number(a.on) || b.person.start_date!.localeCompare(a.person.start_date!));
  return list
    .filter((c, i) => list.findIndex((o) => o.person.person_id === c.person.person_id) === i)
    .sort((a, b) => a.person.full_name.localeCompare(b.person.full_name, "th"));
}

const looks = { done: "bg-brand text-white", skip: "bg-ink text-white", good: "bg-good text-white", wait: "bg-[#ffd58a] text-[#4a2f00]" };

type ChoiceProps = { on: boolean; busy?: boolean; disabled?: boolean; tall?: boolean; look?: keyof typeof looks; icon?: LucideIcon; onClick: () => void; children: React.ReactNode };

function Choice({ on, busy, disabled, tall, look = "done", icon, onClick, children }: ChoiceProps) {
  const Icon = busy ? LoaderCircle : icon;
  // ระหว่างบันทึกให้ปุ่มที่กดเปลี่ยนสีทันที ไม่ต้องรอฐานข้อมูล
  return (
    <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick}
      className={`flex items-center justify-center gap-2 rounded-2xl px-2 font-semibold ${tall ? "min-h-20 flex-col gap-1 text-lg" : "min-h-12"} ${on || busy ? looks[look] : "bg-paper text-ink hover:bg-wash disabled:text-muted"}`}>
      {Icon && <Icon size={tall ? 26 : 20} strokeWidth={2.4} className={busy ? "animate-spin motion-reduce:animate-none" : ""} aria-hidden />}{children}
    </button>
  );
}

type ChipProps = { on: boolean; check?: boolean; busy?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode };

function Chip({ on, check, busy, disabled, onClick, children }: ChipProps) {
  const dark = check ? on : on || busy; // รายชื่อคนกรีดกดเพื่อเอาออกได้ จึงรอผลจริงก่อนเปลี่ยนสี
  return (
    <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick}
      className={`flex min-h-11 items-center gap-1.5 rounded-full border px-4 font-semibold ${busy ? "opacity-60" : ""} ${dark ? "border-ink bg-ink text-white" : "border-line bg-white hover:bg-wash"}`}>
      {check && on && <Check size={17} strokeWidth={2.6} aria-hidden />}{children}
    </button>
  );
}
