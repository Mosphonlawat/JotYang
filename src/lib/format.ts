// ตัวจัดรูปแบบสร้างครั้งเดียวแล้วใช้ซ้ำ ถ้าสร้างใหม่ทุกครั้งที่แสดงตัวเลขหรือวันที่จะช้ากว่าราว 40 เท่า
const money = new Intl.NumberFormat("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2, trailingZeroDisplay: "stripIfInteger" });
const plain = new Intl.NumberFormat("th-TH", { maximumFractionDigits: 2 });
// \u00a0 และ \u2060 คือช่องว่างกับจุดต่อที่ห้ามตัดบรรทัด หน่วยหรือเดือนจะได้ไม่ตกไปอยู่คนละบรรทัดกับตัวเลข
export const amount = (n: number) => money.format(Math.round(Number(n) * 100) / 100 + 0); // + 0 กัน "-0"
export const baht = (n: number) => `${amount(n)}\u00a0บาท`;
export const whole = (n: number) => plain.format(Math.round(Number(n)) + 0); // ตัวเลขใหญ่ในหน้าสรุป ไม่ต้องมีสตางค์
export const num = (n: number, unit?: string) => plain.format(Number(n)) + (unit ? `\u00a0${unit.replace("/", "/\u2060")}` : "");

const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" });
const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const today = () => isoDay.format(new Date());
// วันของไทยจากเวลาที่ฐานข้อมูลบันทึก ซึ่งเก็บเป็นเวลาสากล ช้ากว่าไทย 7 ชั่วโมง
export const dayOf = (iso: string) => isoDay.format(new Date(iso));
export const bangkokHour = () => Number(clock.format(new Date()).slice(0, 2));

// เวลาที่จด: "06:10 น." ถ้าเป็นวันนี้ นอกนั้นบอกวันด้วย
export function whenText(iso: string) {
  const at = new Date(iso), date = isoDay.format(at), time = `${clock.format(at)}\u00a0น.`;
  return date === today() ? time : `${date === addDays(today(), -1) ? "เมื่อวาน" : dayMonth(date)} ${time}`;
}

const utc = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`);
const thai = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("th-TH", { timeZone: "UTC", ...options });
  return (d: string) => formatter.format(utc(d));
};
const oneLine = (format: (d: string) => string) => (d: string) => format(d).replaceAll(" ", "\u00a0");
export const thaiDate = oneLine(thai({ day: "numeric", month: "short", year: "2-digit" }));
export const dayMonth = oneLine(thai({ day: "numeric", month: "short" }));
export const thaiLongDate = thai({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
const weekdays = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
const shortWeekdays = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
export const weekday = (d: string) => weekdays[utc(d).getUTCDay()];
export const shortWeekday = (d: string) => shortWeekdays[utc(d).getUTCDay()];
const monthYear = thai({ month: "long", year: "numeric" });
export const thaiMonth = (month: string) => monthYear(`${month}-01`);

// "25, 26 ธ.ค., 2 ม.ค." เดือนเดียวกันบอกชื่อเดือนครั้งเดียว
export const dateList = (days: string[]) =>
  days.map((d, i) => (days[i + 1]?.slice(0, 7) === d.slice(0, 7) ? String(Number(d.slice(8))) : dayMonth(d))).join(", ");
export const addDays = (d: string, n: number) => new Date(utc(d).getTime() + n * 86_400_000).toISOString().slice(0, 10);
// วันนี้ พรุ่งนี้ เมื่อวาน นอกนั้นบอกวันที่
export function dayName(d: string) {
  const now = today();
  return d === now ? "วันนี้" : d === addDays(now, 1) ? "พรุ่งนี้" : d === addDays(now, -1) ? "เมื่อวาน" : `วันที่ ${dayMonth(d)}`;
}
// วันเดิมของเดือนที่ n ข้างหน้า ถ้าเดือนนั้นไม่มีวันนั้นใช้วันสุดท้ายของเดือน (ตรงกับที่ฐานข้อมูลคิด)
export function addMonths(d: string, n: number) {
  const [y, m, day] = d.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(day, last))).toISOString().slice(0, 10);
}

export const months = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
export const shortMonths = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

// ปีจากลิงก์ (?year=2026) ถ้าไม่ถูกต้องใช้ปีนี้
export function readYear(input?: string) {
  return input && /^20\d\d$/.test(input) ? Number(input) : Number(today().slice(0, 4));
}

// "2026-12" -> วันแรก วันสุดท้าย เดือนก่อน เดือนถัดไป
export function monthInfo(input?: string) {
  const month = input && /^20\d\d-(0[1-9]|1[0-2])$/.test(input) ? input : today().slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const iso = (date: Date) => date.toISOString().slice(0, 10);
  return {
    month,
    first: `${month}-01`,
    last: iso(new Date(Date.UTC(y, m, 0))),
    days: new Date(Date.UTC(y, m, 0)).getUTCDate(),
    startWeekday: new Date(Date.UTC(y, m - 1, 1)).getUTCDay(),
    prev: iso(new Date(Date.UTC(y, m - 2, 1))).slice(0, 7),
    next: iso(new Date(Date.UTC(y, m, 1))).slice(0, 7),
  };
}

export function treeAge(plantedOn: string | null) {
  if (!plantedOn) return null;
  const now = today();
  return Number(now.slice(0, 4)) - Number(plantedOn.slice(0, 4)) - (now.slice(5) < plantedOn.slice(5) ? 1 : 0);
}

export const rateTerms = (kind: "share" | "daily", rate: number) =>
  kind === "share" ? `แบ่ง ${num(100 - Number(rate))}/${num(rate)} (คนกรีดได้ ${num(rate)}%)` : `รายวัน วันละ ${num(rate, "บาท")}`;

export const agreementTerms = (a: { kind: "share" | "daily"; tapper_share_pct: number | null; daily_wage: number | null }) =>
  rateTerms(a.kind, Number(a.kind === "share" ? a.tapper_share_pct : a.daily_wage));
