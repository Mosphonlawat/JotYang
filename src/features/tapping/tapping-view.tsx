import { Empty, PageHeader } from "@/components/ui";
import { getAgreements } from "@/features/agreements/queries";
import { pastPlots, workPlots } from "@/features/agreements/work-select";
import { getPlots } from "@/features/plots/queries";
import { getForecasts } from "@/features/weather/forecast";
import { RainStrip } from "@/features/weather/rain-strip";
import { requireRole } from "@/lib/auth";
import { monthInfo, today } from "@/lib/format";
import { cycleOf } from "./cycle";
import type { CalendarPlot } from "./day-editor";
import { LiveUpdates } from "./live-updates";
import { getCalendarVersion, getPlotPeople, getShifts, getTappingDays } from "./queries";
import { TapCalendar } from "./tap-calendar";

export async function TappingView({ role, search }: { role: "owner" | "tapper"; search: Record<string, string | undefined> }) {
  const m = monthInfo(search.month);
  const now = today(), day = search.day === "today" ? now : search.day ?? "";
  const asked = /^\d{4}-\d\d-\d\d$/.test(day) && day >= m.first && day <= m.last ? day : null;
  const agreementList = getAgreements(), version = getCalendarVersion();
  const plotList = Promise.all([getPlots(), agreementList]).then(([plots, agreements]) => {
    const mine = workPlots(role, plots, agreements);
    const past = role === "tapper" ? pastPlots(plots, agreements).map((p) => ({ ...p, cycle_start: null })) : []; // รอบกรีดตอนนี้ไม่เกี่ยวกับคนที่เลิกงานแล้ว
    return { mine, past, shown: [...mine, ...past] };
  });
  const [profile, stamp, agreements, { mine: myPlots, past, shown }, people, entries, shifts] = await Promise.all([
    requireRole(role), version, agreementList, plotList, getPlotPeople(),
    // อ่านหลังได้เลขเวอร์ชัน ถ้าอีกฝ่ายจดระหว่างนั้น รอบถัดไปจะรู้ว่าต้องโหลดใหม่
    version.then(() => getTappingDays(plotList.then((p) => p.shown), m.first, m.last)), version.then(getShifts),
  ]);
  if (!shown.length) {
    return (
      <>
        <PageHeader title="วันกรีด" />
        <Empty>{role === "owner" ? "เพิ่มแปลงยางก่อนจดวันกรีด" : "ยังไม่มีแปลงที่รับผิดชอบ"}</Empty>
      </>
    );
  }

  const forecasts = getForecasts(myPlots); // ไม่ await ปฏิทินขึ้นก่อน พยากรณ์ตามมาทีหลัง
  const agreementOf = (plotId: string, status: "active" | "ended") => agreements.find((a) => a.plot_id === plotId && a.status === status);
  const calendarPlots = shown.map((p): CalendarPlot => ({
    id: p.id,
    name: p.name,
    product: p.product,
    cycle: cycleOf(p),
    shifted: shifts.filter((s) => s.plot_id === p.id).map((s) => s.tap_date),
    people: people.filter((x) => x.plot_id === p.id),
    editableFrom: (role === "tapper" && agreementOf(p.id, "active")?.start_date) || null,
    leftOn: (past.some((o) => o.id === p.id) && agreementOf(p.id, "ended")?.end_date) || null,
  }));
  const weather = forecasts.then((list) => Object.fromEntries(list.flatMap((f) => f.plots.map((p) => [p.id, Object.fromEntries([...(f.forecast ?? [])].filter(([d]) => d >= now))]))));
  const first = calendarPlots.find((p) => p.id === search.plot) ?? calendarPlots.find((p) => entries.some((e) => e.plot_id === p.id && e.tap_date === asked))
    ?? calendarPlots.find((p) => p.product && !p.leftOn) ?? calendarPlots[0]; // แปลงที่จดได้เลยมาก่อน

  return (
    <>
      <LiveUpdates version={stamp} />
      <TapCalendar key={`${m.month}:${asked}:${search.plot}`} role={role} me={profile.id} now={now} month={m} entries={entries} plots={calendarPlots} weather={weather}
        start={{ date: asked ?? (m.month === now.slice(0, 7) ? now : m.first), plotId: first.id, open: Boolean(asked) }}>
        <RainStrip role={role} plots={myPlots} forecasts={forecasts} />
      </TapCalendar>
    </>
  );
}
