import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudRainWind, CloudSun, Sun } from "lucide-react";
import type { Level } from "./advice";

// สภาพอากาศทั้งวัน
export function WeatherIcon({ code, size = 22 }: { code: number; size?: number }) {
  const Icon = code === 0 ? Sun : code <= 2 ? CloudSun : code === 3 ? Cloud : code <= 48 ? CloudFog : code <= 57 ? CloudDrizzle : code < 95 ? CloudRain : CloudLightning;
  return <Icon size={size} aria-hidden />;
}

// คำแนะนำช่วงกรีด: รูปต่างกันทั้งสามแบบ ไม่ได้บอกด้วยสีอย่างเดียว
const outlookIcon = { good: CloudSun, watch: CloudDrizzle, stop: CloudRainWind };
const onLight = { good: "text-muted", watch: "text-warn", stop: "text-bad" };
const onDark = { good: "text-white/80", watch: "text-[#ffd58a]", stop: "text-[#ffb4ab]" };

export function OutlookIcon({ level, size = 18, dark }: { level: Level; size?: number; dark?: boolean }) {
  const Icon = outlookIcon[level];
  return <Icon size={size} strokeWidth={level === "stop" ? 2.75 : 2} className={(dark ? onDark : onLight)[level]} aria-hidden />;
}
