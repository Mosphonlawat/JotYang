import { QrCode } from "lucide-react";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { HomeHero } from "@/components/home-hero";
import { PhotoButton } from "@/components/photo-button";
import { Badge, Card, Dotted, Empty, PageHeader } from "@/components/ui";
import { skipReasonLabel, tappingLabel } from "@/config/labels";
import { respondAgreement } from "@/features/agreements/actions";
import { getAgreements } from "@/features/agreements/queries";
import { workPlots } from "@/features/agreements/work-select";
import { DueList } from "@/features/fertilizer/due-list";
import { getDueFertilizer } from "@/features/fertilizer/queries";
import { receivePayroll } from "@/features/payroll/actions";
import { getPayrolls } from "@/features/payroll/queries";
import { getPlots } from "@/features/plots/queries";
import { AcidReminder, REMIND_DAYS } from "@/features/tapping/acid-reminder";
import { LiveUpdates } from "@/features/tapping/live-updates";
import { getCalendarVersion, getTappingDays, getTappingLog, hasSharedCalendar } from "@/features/tapping/queries";
import { RecentActivity } from "@/features/tapping/recent-activity";
import { TapToday } from "@/features/tapping/tap-today";
import { DayOutlook } from "@/features/weather/day-outlook";
import { getForecasts } from "@/features/weather/forecast";
import { NextTapCard } from "@/features/weather/next-tap-card";
import { requireRole } from "@/lib/auth";
import { addDays, agreementTerms, baht, num, thaiDate, today } from "@/lib/format";
import { withPhotos, type Search } from "@/lib/query";

export default async function TapperHome({ searchParams }: Search) {
  const joined = (await searchParams).joined === "1";
  const now = today();
  // อ่านเลขเวอร์ชันก่อนวันกรีด ถ้าอีกฝ่ายจดระหว่างนั้น รอบถัดไปจะรู้ว่าต้องโหลดใหม่
  const [profile, version, agreements, payrolls, plots] = await Promise.all([
    requireRole("tapper"), getCalendarVersion(), getAgreements(), getPayrolls(), getPlots(),
  ]);
  const myPlots = workPlots("tapper", plots, agreements);
  const shared = hasSharedCalendar(myPlots);
  const forecasts = getForecasts(myPlots); // ไม่ await พยากรณ์ขึ้นตามมาทีหลัง
  const [recent, due, log, toReceive] = await Promise.all([
    getTappingDays(myPlots, addDays(now, -REMIND_DAYS), addDays(now, 6)), getDueFertilizer(myPlots), shared ? getTappingLog(4) : [],
    withPhotos("payroll", payrolls.filter((p) => p.status === "paid" && p.agreement.status === "active")),
  ]);
  const days = recent.filter((d) => d.tap_date >= now);
  const pending = agreements.filter((a) => a.status === "pending");
  const active = agreements.filter((a) => a.status === "active");
  const mine = recent.filter((d) => active.some((a) => a.plot_id === d.plot_id && a.start_date <= d.tap_date)); // วันก่อนเริ่มงานดูได้อย่างเดียว
  const past = agreements.filter((a) => a.status === "ended" && !active.some((b) => b.plot_id === a.plot_id)); // เลิกงานแล้ว ดูได้อย่างเดียว

  return (
    <>
      <LiveUpdates version={version} />
      <HomeHero name={profile.full_name} />
      <div className="space-y-4">
        <PageHeader title={`สวัสดี ${profile.full_name}`} />
        {joined && active.length > 0 && <p role="status" className="rounded-2xl bg-[#e0f1e8] p-4 font-semibold text-good">เข้าร่วมสวนแล้ว เริ่มจดวันกรีดและใบเสร็จได้เลย</p>}
        {!active.length && (
          <Card title="เข้าร่วมสวนก่อนเริ่มงาน" className="ring-2 ring-brand">
            <p className="mb-4">ขอ QR หรือโค้ดจากเจ้าของสวน แล้วสแกนเพื่อดูเงื่อนไขและกดยอมรับ</p>
            <Link className="btn btn-primary" href="/tapper/join"><QrCode size={20} aria-hidden />สแกน QR หรือกรอกโค้ด</Link>
          </Card>
        )}
        {pending.map((a) => (
          <Card key={a.id} title="ข้อตกลงรอตอบรับ" className="ring-2 ring-brand">
            <p className="font-semibold">{a.plot.name} ({num(a.plot.area_rai, "ไร่")})</p>
            <p>{agreementTerms(a)} · เริ่ม {thaiDate(a.start_date)}</p>
            <p className="mb-4 text-muted">เจ้าของ {a.owner.full_name} {a.owner.phone}</p>
            <div className="flex flex-wrap gap-3">
              <ActionForm action={respondAgreement} submit="ยอมรับ" className="" hidden={{ id: a.id, accept: "yes" }} confirm="ยอมรับข้อตกลงนี้?" />
              <ActionForm action={respondAgreement} submit="ไม่ตกลง" tone="danger" className="" hidden={{ id: a.id, accept: "no" }} confirm="ปฏิเสธข้อตกลงนี้?" />
            </div>
          </Card>
        ))}
        {toReceive.map((p) => (
          <Card key={p.id} title="เจ้าของบันทึกว่าจ่ายเงินแล้ว" className="ring-2 ring-brand">
            <p>{p.agreement.plot.name} · {thaiDate(p.period_start)} ถึง {thaiDate(p.period_end)}</p>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4">
              <p className="text-2xl font-bold tabular-nums">{baht(p.net_amount)}</p>
              <PhotoButton title="สลิปโอนเงิน" label="ดูสลิปโอนเงิน" photos={p.photos} />
            </div>
            <ActionForm action={receivePayroll} submit="ได้รับเงินแล้ว" hidden={{ id: p.id }} confirm="ยืนยันว่าได้รับเงินครบแล้ว?" />
          </Card>
        ))}
        {shared && <TapToday role="tapper" plots={myPlots} days={mine} forecasts={forecasts} />}
        <NextTapCard role="tapper" plots={myPlots} days={recent} />
        <AcidReminder days={mine} />
        <DueList role="tapper" due={due} />
        <RecentActivity role="tapper" me={profile.id} log={log} />
        <Card title="ตารางกรีด 7 วันนี้">
          {!days.length && <Empty>ยังไม่มีตารางกรีดใน 7 วันนี้</Empty>}
          <ul className="divide-y divide-line">
            {days.map((d) => (
              <li key={`${d.plot_id}:${d.tap_date}`} className="flex items-center justify-between gap-3 py-3">
                <span>
                  <strong>{d.tap_date === now ? "วันนี้" : thaiDate(d.tap_date)}</strong> · <span className="inline-block">{d.plot.name}</span>
                  {d.status === "planned" && <DayOutlook forecasts={forecasts} date={d.tap_date} plotIds={[d.plot_id]} words className="flex items-center gap-1.5 text-sm text-muted" />}
                </span>
                <span className="shrink-0"><Badge tone={d.status === "done" ? "good" : d.status === "skipped" ? "warn" : "plain"}>{tappingLabel[d.status]}{d.skip_reason && ` (${skipReasonLabel[d.skip_reason]})`}</Badge></span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="แปลงที่รับผิดชอบ">
          {!active.length && <Empty>ยังไม่มีแปลงที่รับผิดชอบ</Empty>}
          <ul className="divide-y divide-line">
            {active.map((a) => (
              <li key={a.id} className="py-3">
                <p className="font-semibold">{a.plot.name} ({num(a.plot.area_rai, "ไร่")})</p>
                <p className="text-muted"><Dotted text={`${agreementTerms(a)} · เจ้าของ ${a.owner.full_name} ${a.owner.phone}`} /></p>
              </li>
            ))}
            {past.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                <div>
                  <p className="font-semibold">{a.plot.name}</p>
                  <p className="text-muted">เลิกงานแล้ว ทำ {thaiDate(a.start_date)} ถึง {thaiDate(a.end_date!)} ดูได้อย่างเดียว</p>
                </div>
                <Link className="flex min-h-11 items-center font-semibold text-brand underline" href={`/tapper/tapping?plot=${a.plot_id}&month=${a.end_date!.slice(0, 7)}`}>ดูวันกรีด</Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
