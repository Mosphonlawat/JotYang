import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Fragment } from "react";
import Link from "@/components/link";
import { monthInfo, thaiMonth } from "@/lib/format";

export { Fold } from "./fold";

// บนมือถือชื่อหน้าอยู่ใน navbar แล้ว จึงซ่อนหัวข้อ ยกเว้นหน้าที่มีชื่อเฉพาะ (detail)
export function PageHeader({ title, detail, children }: { title: string; detail?: boolean; children?: React.ReactNode }) {
  const hide = detail ? "" : "max-lg:sr-only";
  return (
    <div className={`mb-5 flex flex-wrap items-center justify-between gap-3 ${children ? "" : hide}`}>
      <h1 className={`text-2xl font-bold wrap-anywhere lg:text-3xl ${hide}`}>{title}</h1>
      {children}
    </div>
  );
}

// บรรทัดแรกของหน้าหลัก
export const Greeting = ({ name }: { name: string }) => <h1 className="mb-3 truncate text-2xl leading-snug font-semibold lg:text-3xl">สวัสดี {name}</h1>;

export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card p-5 ${className}`}>
      {title && <h2 className="mb-3 text-lg font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-muted">{hint}</span>}
    </label>
  );
}

const tones = {
  good: "bg-wash text-good",
  warn: "bg-warn-wash text-warn",
  bad: "bg-bad-wash text-bad",
  plain: "bg-line text-ink",
};

export function Badge({ tone = "plain", children }: { tone?: keyof typeof tones; children: React.ReactNode }) {
  return <span className={`inline-block rounded-full px-3 py-0.5 text-sm font-semibold ${tones[tone]}`}>{children}</span>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl bg-wash/60 p-4 text-muted">{children}</p>;
}

// หัวข้อที่กดแล้วกางรายละเอียดลงมา side = สรุปสั้น ๆ ด้านขวา
export function Detail({ title, side, children, className = "" }: { title: string; side?: string; children: React.ReactNode; className?: string }) {
  return (
    <details className={`border-b border-line last:border-0 ${className}`}>
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 leading-snug">
        <span className="flex-1">{title}</span>
        <span className="text-sm text-muted">{side}</span>
        <ChevronDown size={20} className="shrink-0 text-muted in-[details[open]>summary]:rotate-180" aria-hidden />
      </summary>
      <div className="pt-1 pb-6">{children}</div>
    </details>
  );
}

// ข้อความที่คั่นด้วยจุด ขึ้นบรรทัดใหม่ได้เฉพาะหลังจุด ชื่อแปลงและชื่อคนจะได้ไม่ถูกตัดกลางคำ
export function Dotted({ text }: { text: string }) {
  return text.split(" · ").map((part, i, all) => <Fragment key={i}><span className="inline-block wrap-anywhere">{part}{i < all.length - 1 && " ·"}</span> </Fragment>);
}

export function Figures({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
      {items.map((i) => (
        <div key={i.label}>
          <dt className="text-sm text-muted">{i.label}</dt>
          {/* ช่องแคบบนมือถือจอเล็ก ยอดหลักล้านยอมให้หน่วยลงบรรทัดใหม่ ดีกว่าล้นช่อง */}
          <dd className="text-lg font-bold tabular-nums">{i.value.replace("\u00a0", " ")}</dd>
        </div>
      ))}
    </dl>
  );
}

// เลื่อนไปช่วงก่อนหรือถัดไป ไม่มี next = ถึงช่วงล่าสุดแล้ว
export function Stepper({ unit, prev, next, children }: { unit: "เดือน" | "ปี"; prev: string; next?: string; children: React.ReactNode }) {
  const arrow = "flex size-11 items-center justify-center rounded-full";
  return (
    <nav className="flex items-center justify-between" aria-label={`เลือก${unit}`}>
      <Link className={`${arrow} text-muted hover:bg-wash`} href={prev} aria-label={`${unit}ก่อน`}><ChevronLeft aria-hidden /></Link>
      <span className="min-w-20 text-center">{children}</span>
      {next ? <Link className={`${arrow} text-muted hover:bg-wash`} href={next} aria-label={`${unit}ถัดไป`}><ChevronRight aria-hidden /></Link> : <span className={`${arrow} text-line`}><ChevronRight aria-hidden /></span>}
    </nav>
  );
}

export function MonthPicker({ path, month, query = "" }: { path: string; month: string; query?: string }) {
  const { prev, next } = monthInfo(month);
  return <div className="max-lg:w-full"><Stepper unit="เดือน" prev={`${path}?month=${prev}${query}`} next={`${path}?month=${next}${query}`}>{thaiMonth(month)}</Stepper></div>;
}
