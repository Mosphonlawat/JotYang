import "server-only";
import { z } from "zod";
import { addDays, bangkokHour, today } from "@/lib/format";
import { remember } from "@/lib/memo";
import type { Plot } from "@/types";
import { rateTapping, TAPPING_WINDOW, type Outlook } from "./advice";

// พยากรณ์อากาศจาก Open-Meteo: ฟรีสำหรับใช้ส่วนตัว ไม่ต้องมี API key แต่ต้องแสดงที่มาของข้อมูล
const API = "https://api.open-meteo.com/v1/forecast";
const MINUTE = 60_000;

const numbers = z.array(z.number().nullable());
const schema = z.object({
  hourly: z.object({ time: z.array(z.string()), precipitation: numbers, precipitation_probability: numbers }),
  daily: z.object({
    time: z.array(z.string()),
    weather_code: numbers,
    temperature_2m_max: numbers,
    temperature_2m_min: numbers,
    precipitation_probability_max: numbers,
  }),
});
type Raw = z.infer<typeof schema>;

export type DayForecast = { code: number; min: number; max: number; chance: number; tapping: Outlook | null };
export type Forecast = Map<string, DayForecast>;
export type PlotForecast = { plots: Plot[]; forecast: Forecast | null }; // null = โหลดไม่ได้

export const hasLocation = (p: Plot) => p.latitude != null && p.longitude != null;

// วันกรีดที่กำลังจะถึง: หลัง 10 โมงเช้านับเป็นของพรุ่งนี้
export const nextTapDate = () => (bangkokHour() < TAPPING_WINDOW.to ? today() : addDays(today(), 1));

async function load(latitude: string, longitude: string): Promise<Raw | null> {
  const query = new URLSearchParams({
    latitude,
    longitude,
    hourly: "precipitation,precipitation_probability",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    timezone: "Asia/Bangkok",
    past_days: "1", // คืนก่อนวันนี้ก็อยู่ในช่วงที่ต้องดู
    forecast_days: "7",
  });
  try {
    const res = await fetch(`${API}?${query}`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return schema.parse(await res.json());
  } catch (e) {
    // อากาศเป็นข้อมูลเสริม โหลดไม่ได้ก็ต้องใช้หน้าอื่นได้ตามปกติ
    console.error("โหลดพยากรณ์อากาศไม่ได้:", e);
    return null;
  }
}

function toForecast({ hourly, daily }: Raw): Forecast {
  const next = nextTapDate();
  const result: Forecast = new Map();
  daily.time.forEach((date, i) => {
    const code = daily.weather_code[i], max = daily.temperature_2m_max[i], min = daily.temperature_2m_min[i];
    if (code === null || max === null || min === null) return;
    result.set(date, {
      code,
      max: Math.round(max),
      min: Math.round(min),
      chance: daily.precipitation_probability_max[i] ?? 0,
      tapping: date < next ? null : outlook(hourly, date),
    });
  });
  return result;
}

function outlook(hourly: Raw["hourly"], date: string): Outlook | null {
  // ค่าฝนของแต่ละชั่วโมงคือฝนที่ตกในชั่วโมงก่อนหน้า จึงไม่รวมค่าของ 18:00 เอง
  const pad = (h: number) => String(h).padStart(2, "0");
  const from = `${addDays(date, -1)}T${pad(TAPPING_WINDOW.from)}:00`;
  const to = `${date}T${pad(TAPPING_WINDOW.to)}:00`;
  const hours = hourly.time.flatMap((time, i) => {
    const mm = hourly.precipitation[i], chance = hourly.precipitation_probability[i];
    return time > from && time <= to && mm !== null && chance !== null ? [{ hour: Number(time.slice(11, 13)), mm, chance }] : [];
  });
  return hours.length ? rateTapping(hours) : null;
}

// แปลงที่อยู่ใกล้กัน (ช่องละราว 11 กม.) ใช้พยากรณ์ชุดเดียวกัน
export async function getForecasts(plots: Plot[]): Promise<PlotForecast[]> {
  const groups = new Map<string, Plot[]>();
  for (const p of plots.filter(hasLocation)) {
    const cell = `${Number(p.latitude).toFixed(1)},${Number(p.longitude).toFixed(1)}`;
    groups.set(cell, [...(groups.get(cell) ?? []), p]);
  }
  return Promise.all([...groups.values()].map(async (group) => {
    // ส่งพิกัดแบบปัดเศษ (ราว 1 กม.) ไม่เปิดเผยตำแหน่งสวนที่แน่นอนให้บริการภายนอก
    const lat = Number(group[0].latitude).toFixed(2), lon = Number(group[0].longitude).toFixed(2);
    const raw = await remember(`weather:${lat},${lon}`, () => load(lat, lon), (r) => (r ? 30 : 1) * MINUTE);
    return { plots: group, forecast: raw && toForecast(raw) };
  }));
}

const rank = { good: 0, watch: 1, stop: 2 };

// คำแนะนำของวันหนึ่ง ถ้าหลายแปลงต่างกันใช้ของแปลงที่เสี่ยงสุด (ดูเฉพาะแปลงที่มีตารางวันนั้น ถ้ามี)
export function dayOutlook(list: PlotForecast[], date: string, plotIds: string[] = []): Outlook | null {
  const relevant = list.filter((f) => f.plots.some((p) => plotIds.includes(p.id)));
  return (relevant.length ? relevant : list)
    .flatMap((f) => f.forecast?.get(date)?.tapping ?? [])
    .reduce<Outlook | null>((worst, o) => (!worst || rank[o.level] > rank[worst.level] ? o : worst), null);
}
