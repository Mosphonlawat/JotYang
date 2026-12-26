// เกณฑ์แนะนำการกรีดจากพยากรณ์ฝน ปรับตัวเลขได้ที่นี่ที่เดียว
// หลักคิด: ไม่ควรกรีดตอนฝนตกหรือหน้ายางเปียก จึงดูฝนตั้งแต่ 6 โมงเย็นวันก่อน ถึง 10 โมงเช้าของวันกรีด
export const TAPPING_WINDOW = { from: 18, to: 10 };
const STOP = { mm: 2, chance: 60 }; // ต้องเข้าทั้งสองข้อ
const WATCH = { mm: 0.5, chance: 40 }; // เข้าข้อใดข้อหนึ่ง

export type Level = "good" | "watch" | "stop";
export type Outlook = { level: Level; mm: number; chance: number; peakHour: number };
export type HourRain = { hour: number; mm: number; chance: number };

export const adviceLabel: Record<Level, string> = { good: "กรีดได้", watch: "เสี่ยงฝน", stop: "ควรงด" };
export const adviceLine = ({ level, chance }: Outlook) => (level === "watch" ? `เสี่ยงฝน ${chance}%` : `${adviceLabel[level]} โอกาสฝน ${chance}%`);
export const adviceTone = { good: "good", watch: "warn", stop: "bad" } as const;

export function rateTapping(hours: HourRain[]): Outlook {
  const mm = Math.round(hours.reduce((t, h) => t + h.mm, 0) * 10) / 10;
  const chance = Math.max(...hours.map((h) => h.chance));
  // ชั่วโมงที่ฝนหนักสุด ถ้าไม่มีปริมาณฝนให้ดูชั่วโมงที่โอกาสสูงสุด
  const peak = hours.reduce((a, b) => (b.mm > a.mm || (b.mm === a.mm && b.chance > a.chance) ? b : a));
  const level = mm >= STOP.mm && chance >= STOP.chance ? "stop" : mm >= WATCH.mm || chance >= WATCH.chance ? "watch" : "good";
  return { level, mm, chance, peakHour: peak.hour };
}

// บรรทัดสั้นในรายการหลายวัน
export const rainLine = ({ level, chance, peakHour }: Outlook) =>
  chance < 10 ? "ไม่น่ามีฝน" : `โอกาสฝน ${chance}%${level === "good" ? "" : ` มากสุด${hourText(peakHour)}`}`;

export function adviceReason({ level, mm, chance, peakHour }: Outlook) {
  if (level === "good") return chance < 10 ? "ไม่น่ามีฝนช่วงกรีด" : `โอกาสฝนช่วงกรีด ${chance}%`;
  const rain = `โอกาสฝน ${chance}%${mm > 0 ? ` รวม ${mm} มม.` : ""} มากสุด${hourText(peakHour)}`;
  return level === "stop" ? `${rain} หน้ายางน่าจะเปียก` : `${rain} ดูฟ้าและหน้ายางก่อนกรีด`;
}

function hourText(h: number) {
  if (h === 0) return "ตอนเที่ยงคืน";
  if (h < 6) return `ตอนตี\u00a0${h}`;
  if (h < 12) return `ตอน\u00a0${h}\u00a0โมงเช้า`;
  if (h < 19) return `ตอน\u00a0${h - 12}\u00a0โมงเย็น`;
  return `ตอน\u00a0${h - 18}\u00a0ทุ่ม`;
}

// รหัสสภาพอากาศมาตรฐาน WMO ที่ Open-Meteo ใช้
export function weatherLabel(code: number) {
  if (code === 0) return "ฟ้าใส";
  if (code <= 2) return "มีเมฆบางส่วน";
  if (code === 3) return "เมฆมาก";
  if (code <= 48) return "มีหมอก";
  if (code <= 57) return "ฝนปรอย";
  if (code === 61 || code === 80) return "ฝนเล็กน้อย";
  if (code === 63 || code === 81) return "ฝนปานกลาง";
  if (code <= 67 || code === 82) return "ฝนตกหนัก";
  return "ฝนฟ้าคะนอง";
}
