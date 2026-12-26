import { ChevronRight } from "lucide-react";
import { Suspense } from "react";
import Link from "@/components/link";
import { Card, Empty, PageHeader } from "@/components/ui";
import { getAgreements } from "@/features/agreements/queries";
import { workPlots } from "@/features/agreements/work-select";
import { getPlots } from "@/features/plots/queries";
import { getTappingDays } from "@/features/tapping/queries";
import { addDays, dayMonth, today, weekday } from "@/lib/format";
import type { Plot } from "@/types";
import { adviceLabel, adviceReason, rainLine } from "./advice";
import { getForecasts, hasLocation } from "./forecast";
import { levelText, OutlookCircle, OutlookIcon } from "./icons";
import { NoLocation, WeatherCredit } from "./rain-strip";

type Role = "owner" | "tapper";

export async function WeatherView({ role }: { role: Role }) {
  const [plots, agreements] = await Promise.all([getPlots(), role === "tapper" ? getAgreements() : []]);
  const mine = workPlots(role, plots, agreements);
  const missing = mine.filter((p) => !hasLocation(p));
  return (
    <div className="space-y-4">
      <PageHeader title="พยากรณ์อากาศ" />
      {!mine.length ? <Empty>{role === "owner" ? "เพิ่มแปลงยางก่อน แล้วตั้งตำแหน่งแปลง จึงจะดูพยากรณ์ได้" : "ยังไม่มีแปลงที่รับผิดชอบ"}</Empty>
        : missing.length === mine.length ? <NoLocation role={role} plots={mine} />
        : <Suspense fallback={<p className="text-muted">กำลังโหลดพยากรณ์อากาศ...</p>}><Days role={role} plots={mine} /></Suspense>}
      {role === "owner" && missing.length < mine.length && missing.map((p) => (
        <p key={p.id}>{p.name} ยังไม่ได้ตั้งตำแหน่ง <Link className="font-semibold text-brand underline" href={`/owner/plots/${p.id}#location`}>ตั้งเลย</Link></p>
      ))}
    </div>
  );
}

// แปลงที่อยู่ใกล้กันใช้พยากรณ์ชุดเดียวกัน
async function Days({ role, plots }: { role: Role; plots: Plot[] }) {
  const now = today();
  const [groups, entries] = await Promise.all([getForecasts(plots), getTappingDays(plots, now, addDays(now, 6))]);
  return (
    <>
      <div className="grid items-start gap-x-8 gap-y-10 xl:grid-cols-2">
        {groups.map(({ plots: group, forecast }) => {
          const names = group.map((p) => p.name).join(", ");
          const days = [...(forecast ?? [])].flatMap(([date, d]) => (d.tapping ? [{ date, ...d, tapping: d.tapping }] : []));
          if (!days.length) return <Card key={names}><p className="text-muted">โหลดพยากรณ์ของ {names} ไม่ได้ตอนนี้ ลองเปิดใหม่ภายหลัง</p></Card>;
          const [{ date, tapping }, ...rest] = days;
          return (
            <section key={names}>
              <div className="card flex items-center gap-4 bg-brand p-6 text-white">
                <div className="min-w-0 flex-1 leading-snug">
                  <p className="text-mist">{date === now ? "เช้านี้" : "พรุ่งนี้เช้า"} {weekday(date)} {dayMonth(date)}</p>
                  <p className="my-1 text-4xl leading-tight font-bold">{adviceLabel[tapping.level]}</p>
                  <p>{adviceReason(tapping)}</p>
                  {groups.length > 1 && <p className="mt-1 text-mist wrap-anywhere">{names}</p>}
                </div>
                <OutlookIcon level={tapping.level} size={72} className="text-accent" />
              </div>
              <h2 className="mt-6 text-lg font-semibold">เช้าวันไหนกรีดได้</h2>
              <ul className="divide-y divide-line">
                {rest.map((d) => {
                  const planned = entries.filter((e) => e.tap_date === d.date && e.status === "planned" && group.some((p) => p.id === e.plot_id));
                  return (
                    <li key={d.date}>
                      <Link href={`/${role}/tapping?month=${d.date.slice(0, 7)}&day=${d.date}`} className="flex items-center gap-3.5 py-3.5 leading-snug">
                        <OutlookCircle level={d.tapping.level} />
                        <span className="min-w-0 flex-1">
                          {weekday(d.date)} <span className="text-sm text-muted">{dayMonth(d.date)}</span>
                          <span className="block text-sm text-muted">{rainLine(d.tapping)}</span>
                          {planned.length > 0 && <span className="block text-sm wrap-anywhere">มีตารางกรีด {planned.map((e) => e.plot.name).join(", ")}</span>}
                        </span>
                        <span className="shrink-0 text-right"><span className={`font-semibold ${levelText[d.tapping.level]}`}>{adviceLabel[d.tapping.level]}</span><span className="block text-sm text-muted">{d.min}-{d.max}°C</span></span>
                        <ChevronRight size={18} className="shrink-0 text-muted max-[399px]:hidden" aria-hidden />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="card p-4 text-sm text-muted">
        ดูฝนตั้งแต่ 6 โมงเย็นวันก่อน ถึง 10 โมงเช้าของวันกรีด เป็นการคาดการณ์ ดูหน้ายางจริงก่อนกรีดทุกครั้ง <span className="inline-block"><WeatherCredit /></span>
      </p>
    </>
  );
}
