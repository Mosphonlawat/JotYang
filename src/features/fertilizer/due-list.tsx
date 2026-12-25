import { ChevronRight, Sprout } from "lucide-react";
import Link from "@/components/link";
import { thaiDate, today } from "@/lib/format";
import type { DueFertilizer } from "./queries";

function whenText(due: string) {
  const days = Math.round((Date.parse(due) - Date.parse(today())) / 86_400_000);
  return days > 0 ? `อีก ${days} วัน` : days === 0 ? "วันนี้" : `เลยมา ${-days} วัน`;
}

export function DueList({ role, due }: { role: "owner" | "tapper"; due: DueFertilizer[] }) {
  return due.map((d) => (
    <Link key={d.plot_id} href={`/${role}/fertilizer?add=1`} className="flex min-h-18 items-center gap-4 rounded-3xl bg-white py-2 pr-5 pl-2 shadow-soft hover:bg-wash">
      <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-[#e0f1e8] text-good"><Sprout size={24} aria-hidden /></span>
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block font-bold">ถึงรอบใส่ปุ๋ย {d.plot_name}</span>
        <span className="block text-sm text-muted">{whenText(d.next_due_on)} ({thaiDate(d.next_due_on)}) · ครั้งก่อนใส่ {d.formula}</span>
      </span>
      <ChevronRight aria-hidden />
    </Link>
  ));
}
