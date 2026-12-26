import type { LucideIcon } from "lucide-react";
import Link from "@/components/link";

type Props = { href: string; icon: LucideIcon; label: string; value: string; unit: string; sub: string };

// ช่องตัวเลขหนึ่งเรื่อง กดแล้วไปหน้าของเรื่องนั้น
export function Tile({ href, icon: Icon, label, value, unit, sub }: Props) {
  return (
    <Link href={href} className="card relative px-4.5 pt-4 pb-3.5 leading-snug hover:bg-wash max-[359px]:px-3.5">
      <span className="notch size-14" aria-hidden><span className="ml-auto flex size-11.5 items-center justify-center rounded-full bg-tile text-brand"><Icon size={22} /></span></span>
      <span className="block pr-11 wrap-anywhere">{label}</span>
      <span className="mt-3.5 flex flex-wrap items-baseline gap-x-1.5">
        <span className={`font-semibold tabular-nums ${value.length > 7 ? "text-xl" : "text-[1.7rem]"}`}>{value}</span>
        <span className="text-sm text-muted">{unit}</span>
      </span>
      <span className="block text-sm text-muted">{sub}</span>
    </Link>
  );
}
