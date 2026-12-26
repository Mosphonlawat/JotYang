import "server-only";
import { env } from "@/config/env";
import { withCycle, type Shift } from "@/features/tapping/cycle";
import { adviceLine } from "@/features/weather/advice";
import { dayOutlook, getForecasts, type PlotForecast } from "@/features/weather/forecast";
import { addDays, today } from "@/lib/format";
import { createLateClient } from "@/lib/supabase/server";
import type { Plot, TappingDay } from "@/types";
import type { Device } from "./crypto";
import { sendAll, type Message } from "./send";

type Evening = { plots: Plot[]; days: TappingDay[]; shifts: Shift[]; devices: (Device & { role: "owner" | "tapper"; plots: string[] })[] };

// เตือนตอนเย็นวันละครั้ง คืนจำนวนข้อความที่ส่ง (รหัสผิดหรือวันนี้เตือนไปแล้ว ฐานข้อมูลคืนค่าว่าง)
export async function sendEvening() {
  const db = await createLateClient();
  const { data, error } = await db.rpc("evening_push", { p_key: env.cronSecret });
  if (error) throw new Error(error.message);
  if (!data) return 0;
  const { plots, days, shifts, devices } = data as Evening;
  const all = withCycle(plots, days, shifts, today(), addDays(today(), 1)), forecasts = await getForecasts(plots);
  const list = devices.flatMap(({ role, plots: mine, ...device }) => eveningMessages(role, all.filter((d) => mine.includes(d.plot_id)), forecasts).map((message) => ({ device, message })));
  await sendAll(db, list);
  return list.length;
}

// พรุ่งนี้กรีดแปลงไหน ฝนเป็นยังไง และเรื่องของวันนี้ที่ยังค้าง
export function eveningMessages(role: "owner" | "tapper", days: TappingDay[], forecasts: PlotForecast[]): Message[] {
  const now = today(), next = addDays(now, 1), messages: Message[] = [];
  const names = (list: TappingDay[]) => list.map((d) => d.plot.name).join(", ");
  const link = (list: TappingDay[]) => `/${role}/tapping?month=${list[0].tap_date.slice(0, 7)}&day=${list[0].tap_date}&plot=${list[0].plot_id}`;

  const tomorrow = days.filter((d) => d.tap_date === next && d.status === "planned");
  if (tomorrow.length) {
    const rain = tomorrow.map((d) => ({ name: d.plot.name, outlook: dayOutlook(forecasts.filter((f) => f.plots.some((p) => p.id === d.plot_id)), next) }));
    const lines = rain.map(({ name, outlook }) => [tomorrow.length > 1 && name, outlook ? adviceLine(outlook) : tomorrow.length === 1 && "แตะเพื่อดูตารางกรีด"].filter(Boolean).join(" "));
    messages.push({ title: tomorrow.length > 1 ? `พรุ่งนี้กรีด ${tomorrow.length} แปลง` : `พรุ่งนี้กรีด ${tomorrow[0].plot.name}`, body: lines.join("\n"), url: link(tomorrow), tag: "tomorrow" });
  }
  const unwritten = days.filter((d) => d.tap_date === now && d.status === "planned"), acid = days.filter((d) => d.tap_date === now && d.acid_done === false);
  if (unwritten.length) messages.push({ title: "วันนี้ยังไม่ได้จดว่ากรีดไหม", body: names(unwritten), url: link(unwritten), tag: "today" });
  if (acid.length) messages.push({ title: "วันนี้ยังไม่ได้จดหยอดกรด", body: names(acid), url: `/${role}`, tag: "acid" });
  return messages;
}
