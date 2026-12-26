import type { LucideIcon } from "lucide-react";
import Link from "@/components/link";

const dots = { brand: "bg-brand text-white", slate: "bg-slate text-white", amber: "bg-amber text-ink", out: "bg-out text-white" };

type Props = { href: string; icon: LucideIcon; label: string; value: string; unit: string; sub: string; tone?: keyof typeof dots; due?: boolean };

// ช่องตัวเลขหนึ่งเรื่อง กดแล้วไปหน้าของเรื่องนั้น tone = สีประจำเรื่อง, due = มีเรื่องค้าง พื้นเป็นสีเหลือง
export function Tile({ href, icon: Icon, label, value, unit, sub, tone = "brand", due }: Props) {
  return (
    <Link href={href} className={`card relative px-4.5 pt-4 pb-3.5 leading-snug max-[359px]:px-3.5 ${due ? "bg-amber-wash hover:bg-amber/50" : "hover:bg-wash"}`}>
      <span className="notch size-14" aria-hidden><span className={`ml-auto flex size-11.5 items-center justify-center rounded-full ${dots[tone]}`}><Icon size={22} /></span></span>
      <span className="block pr-11 wrap-anywhere">{label}</span>
      <span className="mt-3.5 flex flex-wrap items-baseline gap-x-1.5">
        <span className={`font-bold tabular-nums ${value.length > 7 ? "text-xl" : "text-[1.7rem]"}`}>{value}</span>
        <span className="text-sm text-muted">{unit}</span>
      </span>
      <span className="block text-sm text-muted">{sub}</span>
    </Link>
  );
}
