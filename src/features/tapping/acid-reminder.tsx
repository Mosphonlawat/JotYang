import { FlaskConical } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { addDays, dayMonth, today } from "@/lib/format";
import type { TappingDay } from "@/types";
import { setAcid } from "./actions";

export const REMIND_DAYS = 14; // เตือนเฉพาะวันที่กรีดไม่เกินเท่านี้ เก่ากว่านั้นดูได้ในปฏิทิน

// เตือนในหน้าหลัก แปลงละหนึ่งแถว กดครั้งเดียวจดได้ทุกวันที่ค้าง
export function AcidReminder({ days }: { days: TappingDay[] }) {
  const since = addDays(today(), -REMIND_DAYS), waiting = days.filter((d) => d.acid_done === false && d.id && d.tap_date >= since);
  return [...new Set(waiting.map((d) => d.plot_id))].map((plotId) => {
    const list = waiting.filter((d) => d.plot_id === plotId);
    const dates = [...new Set(list.map((d) => d.tap_date))];
    return (
      <div key={plotId} className="card flex flex-wrap items-center gap-x-4 gap-y-3 p-3">
        <span className="flex size-12.5 shrink-0 items-center justify-center rounded-full bg-warn-wash text-warn"><FlaskConical size={24} aria-hidden /></span>
        <p className="min-w-44 flex-1 leading-snug">
          <span className="block">ยังไม่หยอดกรด <span className="inline-block wrap-anywhere">{list[0].plot.name}</span></span>
          <span className="block text-sm text-muted">กรีดเมื่อ {dates.slice(-3).map(dayMonth).join(", ")}{dates.length > 3 && ` และก่อนหน้าอีก ${dates.length - 3} วัน`}</span>
        </p>
        <ActionForm action={setAcid} submit="หยอดแล้ว" className="" hidden={{ ids: list.map((d) => d.id).join(","), done: "yes" }} />
      </div>
    );
  });
}
