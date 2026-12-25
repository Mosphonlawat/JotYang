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

export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl bg-white p-5 shadow-soft ${className}`}>
      {title && <h2 className="mb-3 text-lg font-bold">{title}</h2>}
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
  good: "bg-[#e0f1e8] text-good",
  warn: "bg-[#fbefd6] text-warn",
  bad: "bg-[#fbe6e6] text-bad",
  plain: "bg-wash text-brand-dark",
};

export function Badge({ tone = "plain", children }: { tone?: keyof typeof tones; children: React.ReactNode }) {
  return <span className={`inline-block rounded-full px-3 py-0.5 text-sm font-semibold ${tones[tone]}`}>{children}</span>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl bg-paper p-4 text-muted">{children}</p>;
}

// ข้อความที่คั่นด้วยจุด ขึ้นบรรทัดใหม่ได้เฉพาะหลังจุด ชื่อแปลงและชื่อคนจะได้ไม่ถูกตัดกลางคำ
export function Dotted({ text }: { text: string }) {
  return text.split(" · ").map((part, i, all) => <Fragment key={i}><span className="inline-block">{part}{i < all.length - 1 && " ·"}</span> </Fragment>);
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

export function MonthPicker({ path, month, query = "" }: { path: string; month: string; query?: string }) {
  const { prev, next } = monthInfo(month);
  return (
    <nav className="flex items-center justify-between gap-1 max-lg:w-full" aria-label="เลือกเดือน">
      <Link className="btn btn-plain px-4" href={`${path}?month=${prev}${query}`} aria-label="เดือนก่อน">‹</Link>
      <span className="min-w-36 text-center font-semibold">{thaiMonth(month)}</span>
      <Link className="btn btn-plain px-4" href={`${path}?month=${next}${query}`} aria-label="เดือนถัดไป">›</Link>
    </nav>
  );
}

export function YearPicker({ year }: { year: number }) {
  return (
    <nav className="flex items-center justify-between gap-1 max-lg:w-full" aria-label="เลือกปี">
      <Link className="btn btn-plain px-4" href={`?year=${year - 1}`} aria-label="ปีก่อน">‹</Link>
      <span className="min-w-24 text-center font-semibold">ปี {year + 543}</span>
      <Link className="btn btn-plain px-4" href={`?year=${year + 1}`} aria-label="ปีถัดไป">›</Link>
    </nav>
  );
}
