import { ArrowUpRight } from "lucide-react";
import Link from "@/components/link";
import { PageHeader, Stepper } from "@/components/ui";
import { monthInfo, shortMonths, today, whole } from "@/lib/format";

// สลับรายเดือนกับรายปี และเลื่อนไปช่วงก่อนหรือถัดไป (ไม่เกินเดือนหรือปีปัจจุบัน)
export function ReportHeader({ year, month }: { year: number; month?: string }) {
  const now = today(), thisYear = Number(now.slice(0, 4));
  const m = month ? monthInfo(month) : null;
  const pill = "flex h-11 items-center rounded-full px-5 max-[359px]:px-4";
  const tab = (label: string, href: string | null) => href
    ? <Link href={href} className={`${pill} bg-tile hover:bg-wash`}>{label}</Link>
    : <span aria-current="page" className={`${pill} bg-brand text-white`}>{label}</span>;
  return (
    <PageHeader title="รายงาน">
      <div className="flex items-center justify-between gap-2 max-lg:w-full max-[359px]:gap-0 lg:gap-8">
        <div className="flex gap-2">
          {tab("เดือน", m ? null : `?month=${year === thisYear ? now.slice(0, 7) : `${year}-12`}`)}
          {tab("ปี", m ? `?year=${year}` : null)}
        </div>
        <div className="-mr-2.5">
          {m ? <Stepper unit="เดือน" prev={`?month=${m.prev}`} next={m.month < now.slice(0, 7) ? `?month=${m.next}` : undefined}>{shortMonths[Number(m.month.slice(5)) - 1]} {year + 543}</Stepper>
            : <Stepper unit="ปี" prev={`?year=${year - 1}`} next={year < thisYear ? `?year=${year + 1}` : undefined}>{year + 543}</Stepper>}
        </div>
      </div>
    </PageHeader>
  );
}

// ตัวเลขสำคัญที่สุดของหน้า ตัวเดียว note = เทียบกับช่วงก่อน
export function Profit({ label, value, note, dark, className = "" }: { label: string; value: number; note: string | null; dark?: boolean; className?: string }) {
  const soft = dark ? "text-mist" : "text-muted", text = whole(value);
  return (
    <div className={className}>
      <p className={soft}>{label}</p>
      <p className="flex flex-wrap items-baseline gap-x-2.5 leading-tight">
        <strong className={`${text.length > 9 ? "text-4xl" : "text-5xl"} leading-tight font-bold tabular-nums ${value < 0 && !dark ? "text-bad" : ""}`}>{text}</strong><span className={`text-xl ${soft}`}>บาท</span>
      </p>
      {note && <p className="mt-2 inline-block rounded-2xl bg-wash px-3.5 py-1 text-sm leading-snug text-brand-dark">{note}</p>}
    </div>
  );
}

// การ์ดเขียวใบเดียวของหน้า ปุ่มมุมขวาบนพาไปดูต่อ
export function Panel({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <section className="card relative bg-brand p-5.5 pb-3.5 text-white">
      <span className="notch size-16">
        <Link href={href} aria-label={label} title={label} className="ml-auto flex size-13 items-center justify-center rounded-full bg-brand text-accent hover:bg-brand-dark"><ArrowUpRight size={24} aria-hidden /></Link>
      </span>
      {children}
    </section>
  );
}
