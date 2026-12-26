import { Sprout } from "lucide-react";
import { NoticeRow } from "@/components/notice-row";
import { thaiDate, today } from "@/lib/format";
import type { DueFertilizer } from "./queries";

function whenText(due: string) {
  const days = Math.round((Date.parse(due) - Date.parse(today())) / 86_400_000);
  return days > 0 ? `อีก ${days} วัน` : days === 0 ? "วันนี้" : `เลยมา ${-days} วัน`;
}

export const DueList = ({ role, due }: { role: "owner" | "tapper"; due: DueFertilizer[] }) => due.map((d) => (
  <NoticeRow key={d.plot_id} href={`/${role}/fertilizer?add=1`} icon={Sprout} title={`ถึงรอบใส่ปุ๋ย ${d.plot_name}`} text={`${whenText(d.next_due_on)} (${thaiDate(d.next_due_on)}) ครั้งก่อนใส่ ${d.formula}`} />
));
