import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudRainWind, CloudSun, Sun } from "lucide-react";
import type { Level } from "./advice";

// สภาพอากาศทั้งวัน
export function WeatherIcon({ code, size = 22 }: { code: number; size?: number }) {
  const Icon = code === 0 ? Sun : code <= 2 ? CloudSun : code === 3 ? Cloud : code <= 48 ? CloudFog : code <= 57 ? CloudDrizzle : code < 95 ? CloudRain : CloudLightning;
  return <Icon size={size} aria-hidden />;
}

// คำแนะนำช่วงกรีด: รูปต่างกันทั้งสามแบบ ไม่ได้บอกด้วยสีอย่างเดียว
const outlookIcon = { good: CloudSun, watch: CloudDrizzle, stop: CloudRainWind };
const quiet = { good: "text-muted", watch: "text-warn", stop: "text-bad" };
export const levelText = { good: "text-good", watch: "text-warn", stop: "text-bad" };
const fill = { good: "bg-wash text-brand", watch: "bg-warn-wash text-warn", stop: "bg-bad-wash text-bad" };

export function OutlookIcon({ level, size = 18, className = quiet[level] }: { level: Level; size?: number; className?: string }) {
  const Icon = outlookIcon[level];
  return <Icon size={size} strokeWidth={level === "stop" ? 2.5 : 2} className={`shrink-0 ${className}`} aria-hidden />;
}

export const OutlookCircle = ({ level }: { level: Level }) => (
  <span className={`flex size-12.5 shrink-0 items-center justify-center rounded-full ${fill[level]}`}><OutlookIcon level={level} size={26} className="" /></span>
);
