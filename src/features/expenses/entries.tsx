import { Fuel, Scissors, ShoppingBag, SprayCan, Sprout, Users, Wrench, type LucideIcon } from "lucide-react";
import Link from "@/components/link";
import { SheetButton } from "@/components/sheet-button";
import { Dotted } from "@/components/ui";
import { amount } from "@/lib/format";

export type Entry = {
  key: string;
  date: string;
  icon: LucideIcon;
  title: string;
  detail: string;
  amount: number;
  // แตะแล้วไปหน้าที่แก้ได้ หรือเปิดหน้าต่างแก้ไข ไม่มีทั้งคู่ = ดูได้อย่างเดียว
  href?: string;
  edit?: { title: string; content: React.ReactNode };
};

// หมวดที่ผู้ดูแลระบบเพิ่มเองดูจากคำในชื่อ ไม่ตรงคำไหนเลยใช้รูปถุง
const icons: [RegExp, LucideIcon][] = [[/ปุ๋ย/, Sprout], [/น้ำมัน|ขนส่ง|รถ/, Fuel], [/อุปกรณ์|เครื่องมือ|ซ่อม/, Wrench], [/หญ้า/, Scissors], [/ยา(?!ง)|เคมี/, SprayCan], [/แรงงาน|ค่าแรง/, Users]];
export const expenseIcon = (category: string) => icons.find(([word]) => word.test(category))?.[1] ?? ShoppingBag;

const looks = { in: { sign: "+", dot: "bg-wash text-brand", money: "text-brand" }, out: { sign: "-", dot: "bg-out-wash text-out", money: "text-out" } };

// รายการเงินเข้า (in) หรือเงินออก (out)
export function Entries({ rows, side }: { rows: Entry[]; side: keyof typeof looks }) {
  const look = looks[side], row = "flex min-h-18 w-full items-center gap-3.5 py-2.5 text-left leading-snug";
  return (
    <ul className="divide-y divide-line">
      {rows.map(({ icon: Icon, href, edit, ...r }) => {
        const body = (
          <>
            <span className={`flex size-11.5 shrink-0 items-center justify-center rounded-full ${look.dot}`}><Icon size={23} aria-hidden /></span>
            <span className="min-w-0 flex-1"><span className="block font-semibold wrap-anywhere">{r.title}</span><span className="block text-sm text-muted wrap-anywhere"><Dotted text={r.detail} /></span></span>
            <span className={`text-lg font-bold whitespace-nowrap tabular-nums ${look.money}`}>{look.sign}{amount(r.amount)}</span>
          </>
        );
        return (
          <li key={r.key}>
            {href ? <Link href={href} className={row}>{body}</Link> : edit ? <SheetButton title={edit.title} label={body} className={row}>{edit.content}</SheetButton> : <div className={row}>{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}
