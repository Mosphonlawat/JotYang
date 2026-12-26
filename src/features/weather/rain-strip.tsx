import { ChevronRight } from "lucide-react";
import { Suspense } from "react";
import Link from "@/components/link";
import { Card } from "@/components/ui";
import { addDays, shortWeekday, today } from "@/lib/format";
import type { Plot } from "@/types";
import { adviceLabel } from "./advice";
import { dayOutlook, hasLocation, type PlotForecast } from "./forecast";
import { levelText, OutlookCircle } from "./icons";

type Role = "owner" | "tapper";
type Props = { role: Role; plots: Plot[]; forecasts: Promise<PlotForecast[]> };

// เช้าวันไหนกรีดได้ ดูทีเดียว 5 วัน กดแล้วเห็นครบ 7 วัน (ขึ้นตามมาเองเมื่อโหลดพยากรณ์เสร็จ)
export const RainStrip = (props: Props) => (
  <Suspense fallback={<p className="h-47 text-muted">กำลังโหลดพยากรณ์อากาศ...</p>}><Loaded {...props} /></Suspense>
);

async function Loaded({ role, plots, forecasts }: Props) {
  if (!plots.length) return null;
  if (!plots.some(hasLocation)) return <NoLocation role={role} plots={plots} />;
  const list = await forecasts, now = today();
  const days = [1, 2, 3, 4, 5].flatMap((n) => {
    const date = addDays(now, n), outlook = dayOutlook(list, date);
    return outlook ? [{ date, ...outlook }] : [];
  });
  if (!days.length) return <Card><p className="text-muted">โหลดพยากรณ์อากาศไม่ได้ตอนนี้ ลองเปิดใหม่ภายหลัง</p></Card>;
  return (
    <section className="relative">
      {/* กดตรงไหนของแถบก็ได้ */}
      <Link href={`/${role}/weather`} className="flex min-h-11 items-center justify-between gap-3 after:absolute after:inset-0">
        <h2 className="text-lg font-semibold">ฝนช่วงกรีด {days.length} วันข้างหน้า</h2>
        <span className="flex shrink-0 items-center text-brand">ดูเพิ่ม<ChevronRight size={18} aria-hidden /></span>
      </Link>
      <ul className="mt-1 grid grid-cols-5 gap-1">
        {days.map((d) => (
          <li key={d.date} className="flex flex-col items-center leading-snug">
            <span className="mb-1 text-sm text-muted">{shortWeekday(d.date)}</span>
            <OutlookCircle level={d.level} />
            <span className="mt-1 text-sm font-semibold">{d.chance}%</span>
            <span className={`text-xs whitespace-nowrap ${levelText[d.level]}`}>{adviceLabel[d.level]}</span>
          </li>
        ))}
      </ul>
      <p className="relative mt-1 text-right text-xs text-muted"><WeatherCredit /></p>
    </section>
  );
}

// ยังไม่มีตำแหน่งแปลง จึงยังดูพยากรณ์ไม่ได้
export function NoLocation({ role, plots }: { role: Role; plots: Plot[] }) {
  return (
    <Card title="พยากรณ์อากาศช่วงกรีด">
      {role === "tapper" ? <p className="text-muted">เจ้าของสวนยังไม่ได้ตั้งตำแหน่งแปลง จึงยังดูพยากรณ์ไม่ได้</p> : (
        <>
          <p className="mb-4">บอกตำแหน่งแปลงก่อน แล้วระบบจะแนะนำว่าเช้าไหนกรีดได้ เช้าไหนควรงด</p>
          <Link className="btn btn-primary" href={`/owner/plots/${plots[0].id}#location`}>ตั้งตำแหน่งแปลง</Link>
        </>
      )}
    </Card>
  );
}

// ต้องแสดงที่มาของข้อมูลทุกหน้าที่มีพยากรณ์ (เงื่อนไขของ Open-Meteo)
export const WeatherCredit = () => <>ข้อมูลอากาศ <a className="underline" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a></>;
