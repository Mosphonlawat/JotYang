import { ArrowRight, ChevronRight, QrCode, Scale } from "lucide-react";
import Link from "next/link";
import { HomeHero } from "@/components/home-hero";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";
import { productLabel, slipLabel, tappingLabel } from "@/config/labels";
import { DueList } from "@/features/fertilizer/due-list";
import { getDueFertilizer } from "@/features/fertilizer/queries";
import { getPlots } from "@/features/plots/queries";
import { getMonthlyReport } from "@/features/reports/queries";
import { getPendingSlips, getRecentSlips } from "@/features/slips/queries";
import { SlipTable } from "@/features/slips/slip-table";
import { AcidReminder, REMIND_DAYS } from "@/features/tapping/acid-reminder";
import { LiveUpdates } from "@/features/tapping/live-updates";
import { getCalendarVersion, getTappingDays, getTappingLog, hasSharedCalendar } from "@/features/tapping/queries";
import { RecentActivity } from "@/features/tapping/recent-activity";
import { TapToday } from "@/features/tapping/tap-today";
import { DayOutlook } from "@/features/weather/day-outlook";
import { getForecasts } from "@/features/weather/forecast";
import { NextTapCard } from "@/features/weather/next-tap-card";
import { requireRole } from "@/lib/auth";
import { addDays, baht, num, thaiDate, thaiMonth, today, weekday } from "@/lib/format";
import type { TappingStatus } from "@/types";

const tile: Record<TappingStatus | "none", string> = {
  done: "bg-brand",
  planned: "bg-white text-ink",
  skipped: "bg-white/10 text-white/70 line-through",
  none: "bg-white/10 text-white/80",
};

const desktopTile: typeof tile = {
  done: "bg-brand text-white",
  planned: "bg-white text-ink outline-2 -outline-offset-2 outline-brand outline-dashed",
  skipped: "bg-line text-muted line-through",
  none: "bg-white text-muted",
};

export default async function OwnerHome() {
  const now = today();
  const slips = getRecentSlips(6); // ต้องขอลิงก์รูปต่ออีกรอบ จึงเริ่มไว้ก่อน ไม่ให้ส่วนอื่นรอ
  // อ่านเลขเวอร์ชันก่อนวันกรีด ถ้าอีกฝ่ายจดระหว่างนั้น รอบถัดไปจะรู้ว่าต้องโหลดใหม่
  const [profile, version, plots, report, pending] = await Promise.all([
    requireRole("owner"), getCalendarVersion(), getPlots(), getMonthlyReport(Number(now.slice(0, 4))), getPendingSlips(),
  ]);
  const shared = hasSharedCalendar(plots);
  const forecasts = getForecasts(plots); // ไม่ await พยากรณ์ขึ้นตามมาทีหลัง
  const [recent, days, due, log] = await Promise.all([
    slips, getTappingDays(plots, addDays(now, -REMIND_DAYS), addDays(now, 9)), getDueFertilizer(plots), shared ? getTappingLog(4) : [],
  ]);
  const m = report.find((r) => r.month === Number(now.slice(5, 7)));
  const money = m && ([["รายรับ", m.income], ["ค่าจ้างคนกรีด", m.wages], ["รายจ่าย", m.expense]] as const);

  // วันหนึ่งอาจมีหลายแปลง แสดงสถานะที่สำคัญสุด
  const week = Array.from({ length: 10 }, (_, i) => {
    const date = addDays(now, i), list = days.filter((d) => d.tap_date === date);
    const status: keyof typeof tile = (["done", "planned", "skipped"] as const).find((s) => list.some((d) => d.status === s)) ?? "none";
    return {
      date, status, name: i ? weekday(date) : "วันนี้", text: status === "none" ? "ไม่กรีด" : tappingLabel[status],
      href: `/owner/tapping?month=${date.slice(0, 7)}&day=${date}`, outlook: { forecasts, date, plotIds: list.map((d) => d.plot_id) },
    };
  });

  return (
    <>
      <LiveUpdates version={version} />
      <HomeHero name={profile.full_name} />
      <div className="space-y-4">
        <PageHeader title="หน้าหลัก" />
        {shared && <TapToday role="owner" plots={plots} days={days} forecasts={forecasts} />}
        <NextTapCard role="owner" plots={plots} days={days} />
        <AcidReminder days={days} />
        <DueList role="owner" due={due} />
        <RecentActivity role="owner" me={profile.id} log={log} />
        {/* การ์ดเชิญคนกรีดบนคอม (มือถือมีแถวของตัวเองด้านล่าง) */}
        {plots.length > 0 && (
          <Link href="/owner/invite" className="hidden items-center gap-4 rounded-2xl bg-white p-4 pr-5 shadow-soft hover:bg-wash lg:flex">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-wash text-brand"><QrCode size={24} aria-hidden /></span>
            <span className="flex-1 leading-snug">
              <span className="block font-bold">เชิญคนกรีดเข้าดูแลสวน</span>
              <span className="block text-sm text-muted">ส่งลิงก์ หรือให้สแกน QR</span>
            </span>
            <ChevronRight aria-hidden />
          </Link>
        )}
        {!plots.length && (
          <Card title="เริ่มใช้งาน">
            <p className="mb-4">เพิ่มแปลงยางก่อน แล้วจึงจดวันกรีด ใบเสร็จการขาย และรายจ่ายได้</p>
            <Link className="btn btn-primary" href="/owner/plots">เพิ่มแปลงยาง</Link>
          </Card>
        )}

        {/* รูปแบบเว็บสำหรับจอคอม */}
        <div className="hidden space-y-6 lg:block">
          {money && (
            <dl className="grid grid-cols-4 divide-x divide-line rounded-2xl bg-white shadow-soft">
              {[...money, ["กำไร", m.profit] as const].map(([label, value]) => (
                <div key={label} className="p-5">
                  <dt className="text-sm text-muted">{label} {thaiMonth(now.slice(0, 7))}</dt>
                  <dd className="mt-1 text-xl font-bold tabular-nums xl:text-2xl">{baht(value)}</dd>
                </div>
              ))}
            </dl>
          )}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-bold">ตารางกรีด 10 วัน</h2>
              <Link href="/owner/tapping" className="font-semibold text-brand underline">ดูปฏิทิน</Link>
            </div>
            <ul className="grid grid-cols-10 gap-2">
              {week.map((d) => (
                <li key={d.date}>
                  <Link href={d.href} className={`relative block rounded-2xl px-2 py-3 text-center ${desktopTile[d.status]}`}>
                    <span className="block text-sm">{d.name}</span>
                    <span className="block text-2xl font-bold">{Number(d.date.slice(8))}</span>
                    <span className="flex h-6 justify-center text-xs"><DayOutlook {...d.outlook} dark={d.status === "done"} className="flex items-center gap-1" /></span>
                    <span className="block text-xs">{d.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-3 text-xl font-bold">
                ใบเสร็จล่าสุด{pending.length > 0 && <Badge tone="warn">รอยืนยัน {pending.length} ใบ</Badge>}
              </h2>
              <Link href="/owner/slips" className="font-semibold text-brand underline">ดูทั้งหมด</Link>
            </div>
            {recent.length ? <SlipTable slips={recent} role="owner" /> : <Empty>ยังไม่มีใบเสร็จการขาย กด &quot;จดรายการ&quot; เพื่อจดใบแรก</Empty>}
          </section>
        </div>

        {/* รูปแบบแอปสำหรับมือถือและแท็บเล็ต */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:hidden">
          {plots.length > 0 && (
            <Link href="/owner/invite" className="flex min-h-18 items-center gap-4 rounded-full bg-white py-2 pr-5 pl-2 shadow-soft md:col-span-2">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-wash text-brand"><QrCode size={24} aria-hidden /></span>
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block font-bold">เชิญคนกรีด</span>
                <span className="block truncate text-sm text-muted">ส่งลิงก์ หรือให้สแกน QR</span>
              </span>
              <ChevronRight aria-hidden />
            </Link>
          )}

          {pending.length > 0 && (
            <Link href={`/owner/slips?month=${pending[0].sold_on.slice(0, 7)}`} className="flex min-h-18 items-center gap-4 rounded-full bg-white py-2 pr-5 pl-2 shadow-soft md:col-span-2">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-[#fbefd6] text-warn"><Scale size={24} aria-hidden /></span>
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block font-bold">ใบเสร็จรอยืนยัน {pending.length} ใบ</span>
                <span className="block truncate text-sm text-muted">{pending[0].agreement?.tapper.full_name} · {baht(pending[0].total_amount)}</span>
              </span>
              <ChevronRight aria-hidden />
            </Link>
          )}

          <section className="flex flex-col justify-between gap-8 overflow-hidden rounded-3xl bg-ink py-5 text-white">
            <ul className="rail px-5">
              {week.map((d) => (
                <li key={d.date} className="shrink-0 snap-start scroll-ml-5">
                  <Link href={d.href} className={`relative flex h-36 w-24 flex-col justify-between rounded-2xl p-3 ${tile[d.status]}`}>
                    <span className="text-sm">{d.name}</span>
                    <DayOutlook {...d.outlook} dark={d.status !== "planned"} className="flex items-center gap-1 text-sm" />
                    <span>
                      <span className="block text-3xl leading-tight font-bold">{Number(d.date.slice(8))}</span>
                      <span className="text-sm">{d.text}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/owner/tapping" className="flex items-center justify-between gap-4 px-5">
              <h2 className="text-2xl font-bold">ตารางกรีด</h2>
              <span className="flex size-11 items-center justify-center rounded-full bg-white/20"><ArrowRight aria-hidden /></span>
            </Link>
          </section>

          {money && (
            <Link href="/owner/reports" className="flex flex-col justify-between gap-6 rounded-3xl bg-white p-5 shadow-soft">
              <span>
                <span className="block text-muted">กำไร {thaiMonth(now.slice(0, 7))}</span>
                <strong className="text-3xl tabular-nums sm:text-4xl">{baht(m.profit)}</strong>
              </span>
              <dl className="space-y-2 border-t border-line pt-4">
                {money.map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3"><dt className="text-muted">{label}</dt><dd className="font-semibold tabular-nums">{baht(value)}</dd></div>
                ))}
              </dl>
            </Link>
          )}

          <section className="mt-2 md:col-span-2">
            <Link href="/owner/slips" className="mb-3 inline-flex min-h-11 items-center gap-2">
              <h2 className="text-2xl font-bold">ใบเสร็จล่าสุด</h2><ChevronRight aria-hidden />
            </Link>
            {!recent.length && <Empty>ยังไม่มีใบเสร็จการขาย กดปุ่ม + เพื่อจดใบแรก</Empty>}
            <ul className="grid grid-cols-2 gap-x-3 gap-y-5">
              {recent.map((s) => (
                <li key={s.id}>
                  <Link href={`/owner/slips?month=${s.sold_on.slice(0, 7)}`} className="block">
                    <span className="relative mb-2 flex aspect-4/3 items-center justify-center overflow-hidden rounded-3xl bg-wash text-brand">
                      {s.photo_url
                        // ลิงก์รูปหมดอายุทุกชั่วโมง จึงไม่ใช้ next/image ที่เก็บแคช
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={s.photo_url} alt="" className="size-full object-cover" loading="lazy" />
                        : <span className="text-center"><strong className="block text-2xl tabular-nums sm:text-3xl">{num(s.net_kg)}</strong>กิโลกรัม</span>}
                      {s.status === "pending" && <span className="absolute top-2 left-2"><Badge tone="warn">{slipLabel.pending}</Badge></span>}
                    </span>
                    <strong className="block text-lg leading-snug tabular-nums">{baht(s.total_amount)}</strong>
                    <span className="block truncate">{productLabel[s.product]} {num(s.net_kg, "กก.")}</span>
                    <span className="block truncate text-sm text-muted">{thaiDate(s.sold_on)} · {s.plot.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
