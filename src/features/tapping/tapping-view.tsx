import { Empty, PageHeader } from "@/components/ui";
import { getAgreements } from "@/features/agreements/queries";
import { pastPlots, workPlots } from "@/features/agreements/work-select";
import { getPlots } from "@/features/plots/queries";
import { getForecasts, nextTapDate } from "@/features/weather/forecast";
import { NextTapCard } from "@/features/weather/next-tap-card";
import { requireRole } from "@/lib/auth";
import { monthInfo, today } from "@/lib/format";
import { cycleOf } from "./cycle";
import type { CalendarPlot } from "./day-editor";
import { LiveUpdates } from "./live-updates";
import { getCalendarVersion, getPlotPeople, getShifts, getTappingDays, hasSharedCalendar } from "./queries";
import { TapCalendar } from "./tap-calendar";

export async function TappingView({ role, search }: { role: "owner" | "tapper"; search: Record<string, string | undefined> }) {
  const m = monthInfo(search.month);
  const now = today(), soon = nextTapDate(), day = search.day === "today" ? now : search.day ?? "";
  const asked = /^\d{4}-\d\d-\d\d$/.test(day) && day >= m.first && day <= m.last ? day : null;
  // อ่านเลขเวอร์ชันก่อนวันกรีด ถ้าอีกฝ่ายจดระหว่างนั้น รอบถัดไปจะรู้ว่าต้องโหลดใหม่
  const [profile, version, plots, agreements] = await Promise.all([requireRole(role), getCalendarVersion(), getPlots(), getAgreements()]);
  const myPlots = workPlots(role, plots, agreements);
  const past = role === "tapper" ? pastPlots(plots, agreements).map((p) => ({ ...p, cycle_start: null })) : []; // รอบกรีดตอนนี้ไม่เกี่ยวกับคนที่เลิกงานแล้ว
  const shown = [...myPlots, ...past];
  if (!shown.length) {
    return (
      <>
        <PageHeader title="วันกรีด" />
        <Empty>{role === "owner" ? "เพิ่มแปลงยางก่อนจดวันกรีด" : "ยังไม่มีแปลงที่รับผิดชอบ"}</Empty>
      </>
    );
  }

  const shared = hasSharedCalendar(shown);
  const [entries, nextDay, shifts, people, forecasts] = await Promise.all([
    getTappingDays(shown, m.first, m.last), soon.startsWith(m.month) ? [] : getTappingDays(myPlots, soon, soon),
    shared ? getShifts() : [], shared ? getPlotPeople() : [], getForecasts(myPlots),
  ]);
  const agreementOf = (plotId: string, status: "active" | "ended") => agreements.find((a) => a.plot_id === plotId && a.status === status);
  const calendarPlots = shown.map((p): CalendarPlot => ({
    id: p.id,
    name: p.name,
    // ถ้ายังไม่ได้รันไฟล์ 007 หรือ 008 จะไม่มีช่องเหล่านี้ หน้าต่างจดจะบอกให้ไปรันก่อน
    ...("product" in p && { product: p.product }),
    ...("cycle_tap" in p && { cycle: cycleOf(p) }),
    shifted: shifts.filter((s) => s.plot_id === p.id).map((s) => s.tap_date),
    people: people.filter((x) => x.plot_id === p.id),
    editableFrom: (role === "tapper" && agreementOf(p.id, "active")?.start_date) || null,
    leftOn: (past.some((o) => o.id === p.id) && agreementOf(p.id, "ended")?.end_date) || null,
  }));
  const weather = Object.fromEntries(forecasts.flatMap((f) => f.plots.map((p) => [p.id, Object.fromEntries([...(f.forecast ?? [])].filter(([d]) => d >= now))])));
  const first = calendarPlots.find((p) => p.id === search.plot) ?? calendarPlots.find((p) => entries.some((e) => e.plot_id === p.id && e.tap_date === asked)) ?? calendarPlots[0];

  return (
    <>
      <LiveUpdates version={version} />
      <TapCalendar key={`${m.month}:${asked}:${search.plot}`} role={role} me={profile.id} now={now} month={m} entries={entries} plots={calendarPlots} weather={weather}
        start={{ date: asked ?? (m.month === now.slice(0, 7) ? now : m.first), plotId: first.id, open: Boolean(asked) }}>
        <NextTapCard role={role} plots={myPlots} days={[...entries, ...nextDay]} />
      </TapCalendar>
    </>
  );
}
