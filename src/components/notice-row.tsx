import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "@/components/link";

type Props = { href: string; icon: LucideIcon; title: string; text: string; quiet?: boolean };

// แถวที่กดไปทำต่อ พื้นไอคอนเหลือง = มีเรื่องค้าง, quiet = ทางลัดธรรมดา
export function NoticeRow({ href, icon: Icon, title, text, quiet }: Props) {
  return (
    <Link href={href} className="card flex items-center gap-4 p-3 pr-4 leading-snug hover:bg-wash">
      <span className={`flex size-12.5 shrink-0 items-center justify-center rounded-full ${quiet ? "bg-white text-brand" : "bg-warn-wash text-warn"}`}><Icon size={24} aria-hidden /></span>
      <span className="min-w-0 flex-1"><span className="block wrap-anywhere">{title}</span><span className="block text-sm text-muted wrap-anywhere">{text}</span></span>
      <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />
    </Link>
  );
}
