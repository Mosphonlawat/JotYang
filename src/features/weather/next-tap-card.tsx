import { ChevronRight } from "lucide-react";
import { Suspense } from "react";
import Link from "@/components/link";
import { Card } from "@/components/ui";
import { tappingLabel } from "@/config/labels";
import { thaiDate, today } from "@/lib/format";
import type { Plot, TappingDay } from "@/types";
import { adviceLabel, adviceReason } from "./advice";
import { getForecasts, hasLocation, nextTapDate } from "./forecast";
import { OutlookIcon } from "./icons";

const circle = { good: "bg-[#e0f1e8]", watch: "bg-[#fbefd6]", stop: "bg-[#fbe6e6]" };
const word = { good: "text-good", watch: "text-warn", stop: "text-bad" };

type Props = { role: "owner" | "tapper"; plots: Plot[]; days: TappingDay[] };

// การ์ดตอบคำถามเดียว: เช้าที่จะถึงนี้กรีดได้ไหม (ขึ้นตามมาเองเมื่อโหลดพยากรณ์เสร็จ)
export const NextTapCard = (props: Props) => (
  <Suspense fallback={<Card><p className="min-h-43 text-muted md:min-h-38">กำลังโหลดพยากรณ์อากาศ...</p></Card>}><Loaded {...props} /></Suspense>
);

async function Loaded({ role, plots, days }: Props) {
  if (!plots.length) return null;
  const missing = plots.filter((p) => !hasLocation(p));

  if (missing.length === plots.length) {
    return (
      <Card title="พยากรณ์อากาศช่วงกรีด">
        {role === "owner" ? (
          <>
            <p className="mb-4">บอกตำแหน่งแปลงก่อน แล้วระบบจะแนะนำว่าเช้าไหนกรีดได้ เช้าไหนควรงด</p>
            <Link className="btn btn-primary" href={`/owner/plots/${missing[0].id}#location`}>ตั้งตำแหน่งแปลง</Link>
          </>
        ) : <p className="text-muted">เจ้าของสวนยังไม่ได้ตั้งตำแหน่งแปลง จึงยังดูพยากรณ์ไม่ได้</p>}
      </Card>
    );
  }

  const date = nextTapDate();
  const groups = await getForecasts(plots);

  return (
    <Card>
      <Link href={`/${role}/tapping?month=${date.slice(0, 7)}&day=${date}`} className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">
          {date === today() ? "เช้านี้" : "พรุ่งนี้เช้า"} <span className="text-base font-normal text-muted">{thaiDate(date)}</span>
        </h2>
        <ChevronRight aria-hidden />
      </Link>
      <ul className="divide-y divide-line">
        {groups.map(({ plots: group, forecast }) => {
          const outlook = forecast?.get(date)?.tapping;
          const status = (["planned", "done", "skipped"] as const).find((s) => days.some((d) => d.tap_date === date && d.status === s && group.some((p) => p.id === d.plot_id)));
          return (
            <li key={group[0].id} className="flex items-center gap-4 py-3">
              {outlook ? (
                <>
                  <span className={`flex size-14 shrink-0 items-center justify-center rounded-full ${circle[outlook.level]}`}><OutlookIcon level={outlook.level} size={28} /></span>
                  <div className="min-w-0 flex-1 leading-snug">
                    <p className={`text-xl font-bold ${word[outlook.level]}`}>{adviceLabel[outlook.level]}</p>
                    <p>{adviceReason(outlook)}</p>
                    <p className="mt-0.5 text-sm text-muted">{group.map((p) => p.name).join(", ")} · {status === "planned" ? "มีตารางกรีด" : status ? tappingLabel[status] : "ไม่มีตารางกรีด"}</p>
                  </div>
                </>
              ) : <p className="text-muted">โหลดพยากรณ์ของ {group.map((p) => p.name).join(", ")} ไม่ได้ตอนนี้ ลองเปิดใหม่ภายหลัง</p>}
            </li>
          );
        })}
      </ul>
      {role === "owner" && missing.map((p) => (
        <p key={p.id} className="text-sm">
          {p.name} ยังไม่ได้ตั้งตำแหน่ง <Link className="font-semibold text-brand underline" href={`/owner/plots/${p.id}#location`}>ตั้งเลย</Link>
        </p>
      ))}
      <p className="mt-1 text-sm text-muted">
        เป็นการคาดการณ์ ดูหน้ายางจริงก่อนกรีดทุกครั้ง · ข้อมูลอากาศ <a className="underline" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
      </p>
    </Card>
  );
}
