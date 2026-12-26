import { CalendarDays, QrCode, Wallet } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import Link from "@/components/link";
import { PhotoButton } from "@/components/photo-button";
import { Tile } from "@/components/tile";
import { Badge, Card, Dotted, Empty, Greeting } from "@/components/ui";
import { skipReasonLabel, tappingLabel } from "@/config/labels";
import { respondAgreement } from "@/features/agreements/actions";
import { getAgreements } from "@/features/agreements/queries";
import { workPlots } from "@/features/agreements/work-select";
import { DueList } from "@/features/fertilizer/due-list";
import { getDueFertilizer } from "@/features/fertilizer/queries";
import { receivePayroll } from "@/features/payroll/actions";
import { getOwed, getPayrolls } from "@/features/payroll/queries";
import { getPlots } from "@/features/plots/queries";
import { publicKey } from "@/features/push/crypto";
import { PushInvite } from "@/features/push/push-card";
import { countDates } from "@/features/reports/summary";
import { AcidReminder, REMIND_DAYS } from "@/features/tapping/acid-reminder";
import { LiveUpdates } from "@/features/tapping/live-updates";
import { getCalendarVersion, getTappingDays, getTappingLog } from "@/features/tapping/queries";
import { RecentActivity } from "@/features/tapping/recent-activity";
import { TapToday } from "@/features/tapping/tap-today";
import { getForecasts } from "@/features/weather/forecast";
import { RainStrip } from "@/features/weather/rain-strip";
import { requireRole } from "@/lib/auth";
import { addDays, agreementTerms, baht, dayMonth, monthInfo, num, thaiDate, today, weekday, whole } from "@/lib/format";
import { withPhotos, type Search } from "@/lib/query";

export default async function TapperHome({ searchParams }: Search) {
  const joined = (await searchParams).joined === "1";
  const now = today(), first = monthInfo().first;
  const from = [first, addDays(now, -REMIND_DAYS)].sort()[0]; // ทั้งเดือนนี้ และย้อนพอสำหรับเตือนหยอดกรด
  const agreementList = getAgreements(), version = getCalendarVersion();
  const plotList = Promise.all([getPlots(), agreementList]).then(([plots, agreements]) => workPlots("tapper", plots, agreements));
  const [profile, stamp, agreements, plots, toReceive, owed, due, recent, log] = await Promise.all([
    requireRole("tapper"), version, agreementList, plotList,
    getPayrolls().then((list) => withPhotos("payroll", list.filter((p) => p.status === "paid" && p.agreement.status === "active"))), getOwed(), getDueFertilizer(plotList),
    // อ่านหลังได้เลขเวอร์ชัน ถ้าอีกฝ่ายจดระหว่างนั้น รอบถัดไปจะรู้ว่าต้องโหลดใหม่
    version.then(() => getTappingDays(plotList, from, addDays(now, 6))), version.then(() => getTappingLog(4)),
  ]);
  const forecasts = getForecasts(plots), pushKey = publicKey(); // ไม่ await พยากรณ์ขึ้นตามมาทีหลัง
  const days = recent.filter((d) => d.tap_date >= now);
  const pending = agreements.filter((a) => a.status === "pending");
  const active = agreements.filter((a) => a.status === "active");
  const mine = recent.filter((d) => active.some((a) => a.plot_id === d.plot_id && a.start_date <= d.tap_date)); // วันก่อนเริ่มงานดูได้อย่างเดียว
  const past = agreements.filter((a) => a.status === "ended" && !active.some((b) => b.plot_id === a.plot_id)); // เลิกงานแล้ว ดูได้อย่างเดียว
  const thisMonth = mine.filter((d) => d.tap_date >= first && d.tap_date <= now);
  const worked = thisMonth.filter((d) => d.status === "done" && d.workers?.some((w) => active.some((a) => a.id === w.agreement_id)));

  return (
    <>
      <LiveUpdates version={stamp} />
      <Greeting name={profile.full_name} />
      <div className="grid items-start gap-x-8 gap-y-5 lg:grid-cols-2">
        <div className="space-y-5">
          {joined && active.length > 0 && <p role="status" className="rounded-2xl bg-wash p-4 font-semibold text-good">เข้าร่วมสวนแล้ว เริ่มจดวันกรีดและใบเสร็จได้เลย</p>}
          {!active.length && (
            <Card title="เข้าร่วมสวนก่อนเริ่มงาน" className="ring-2 ring-brand">
              <p className="mb-4">ขอ QR หรือโค้ดจากเจ้าของสวน แล้วสแกนเพื่อดูเงื่อนไขและกดยอมรับ</p>
              <Link className="btn btn-primary" href="/tapper/join"><QrCode size={20} aria-hidden />สแกน QR หรือกรอกโค้ด</Link>
            </Card>
          )}
          {pending.map((a) => (
            <Card key={a.id} title="ข้อตกลงรอตอบรับ" className="ring-2 ring-brand">
              <p className="font-semibold wrap-anywhere">{a.plot.name} ({num(a.plot.area_rai, "ไร่")})</p>
              <p>{agreementTerms(a)} · เริ่ม {thaiDate(a.start_date)}</p>
              <p className="mb-4 text-muted wrap-anywhere">เจ้าของ {a.owner.full_name} {a.owner.phone}</p>
              <div className="flex flex-wrap gap-3">
                <ActionForm action={respondAgreement} submit="ยอมรับ" className="" hidden={{ id: a.id, accept: "yes" }} confirm="ยอมรับข้อตกลงนี้?" />
                <ActionForm action={respondAgreement} submit="ไม่ตกลง" tone="danger" className="" hidden={{ id: a.id, accept: "no" }} confirm="ปฏิเสธข้อตกลงนี้?" />
              </div>
            </Card>
          ))}
          {toReceive.map((p) => (
            <Card key={p.id} title="เจ้าของบันทึกว่าจ่ายเงินแล้ว" className="ring-2 ring-brand">
              <p className="wrap-anywhere">{p.agreement.plot.name} · {thaiDate(p.period_start)} ถึง {thaiDate(p.period_end)}</p>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4">
                <p className="text-2xl font-bold tabular-nums">{baht(p.net_amount)}</p>
                <PhotoButton title="สลิปโอนเงิน" label="ดูสลิปโอนเงิน" photos={p.photos} />
              </div>
              <ActionForm action={receivePayroll} submit="ได้รับเงินแล้ว" hidden={{ id: p.id }} confirm="ยืนยันว่าได้รับเงินครบแล้ว?" />
            </Card>
          ))}
          {plots.length > 0 && <TapToday role="tapper" plots={plots} days={mine} forecasts={forecasts} />}
          <AcidReminder days={mine} />
          <DueList role="tapper" due={due} />
          <RainStrip role="tapper" plots={plots} forecasts={forecasts} />
        </div>
        <div className="space-y-3.5">
          {agreements.length > 0 && (
            <div className="grid grid-cols-2 gap-3.5">
              <Tile href="/tapper/income" icon={Wallet} tone="amber" due={owed > 0} label="ค่าจ้าง" value={whole(owed)} unit="บาท" sub={owed > 0 ? "รอจ่าย" : "ไม่มีค้างจ่าย"} />
              <Tile href="/tapper/tapping" icon={CalendarDays} tone="slate" label="กรีดแล้ว" value={String(countDates(worked))} unit="วัน" sub="เดือนนี้" />
            </div>
          )}
          {active.length > 0 && pushKey && <PushInvite publicKey={pushKey} />}
          <RecentActivity role="tapper" me={profile.id} log={log} />
          <Card title="ตารางกรีด 7 วันนี้">
            {!days.length && <Empty>ยังไม่มีตารางกรีดใน 7 วันนี้</Empty>}
            <ul className="-my-1 divide-y divide-line">
              {[...new Set(days.map((d) => d.tap_date))].map((date) => (
                <li key={date} className="flex gap-4 py-2.5 leading-snug">
                  <span className="w-31 shrink-0">{date === now ? "วันนี้" : `${weekday(date)} ${dayMonth(date)}`}</span>
                  <span className="min-w-0 flex-1 space-y-1">
                    {days.filter((d) => d.tap_date === date).map((d) => (
                      <span key={d.plot_id} className="flex flex-wrap items-center gap-x-2 wrap-anywhere">
                        {d.plot.name}
                        {d.status !== "planned" && <Badge tone={d.status === "done" ? "good" : "warn"}>{tappingLabel[d.status]}{d.skip_reason && ` (${skipReasonLabel[d.skip_reason]})`}</Badge>}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="แปลงที่รับผิดชอบ">
            {!active.length && <Empty>ยังไม่มีแปลงที่รับผิดชอบ</Empty>}
            <ul className="divide-y divide-line">
              {active.map((a) => (
                <li key={a.id} className="py-3">
                  <p className="font-semibold wrap-anywhere">{a.plot.name} ({num(a.plot.area_rai, "ไร่")})</p>
                  <p className="text-muted"><Dotted text={`${agreementTerms(a)} · เจ้าของ ${a.owner.full_name} ${a.owner.phone}`} /></p>
                </li>
              ))}
              {past.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                  <div>
                    <p className="font-semibold wrap-anywhere">{a.plot.name}</p>
                    <p className="text-muted">เลิกงานแล้ว ทำ {thaiDate(a.start_date)} ถึง {thaiDate(a.end_date!)} ดูได้อย่างเดียว</p>
                  </div>
                  <Link className="flex min-h-11 items-center font-semibold text-brand underline" href={`/tapper/tapping?plot=${a.plot_id}&month=${a.end_date!.slice(0, 7)}`}>ดูวันกรีด</Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
