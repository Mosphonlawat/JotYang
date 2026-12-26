import { Empty } from "@/components/ui";
import { skipReasonLabel } from "@/config/labels";
import { dateList } from "@/lib/format";
import { countAcid, countSkips, type Skip, type Tap } from "./summary";

// วันกรีด วันงดกรีดแยกเหตุผล และวันที่หยอดกรดแล้ว period = ปีหรือเดือน ถ้าเป็นเดือนบอกด้วยว่ากรีดวันไหนบ้าง
export function TapSummary({ period, taps, skips }: { period: string; taps: Tap[]; skips: Skip[] }) {
  const skip = countSkips(period, skips), acid = countAcid(period, taps);
  const dates = [...new Set(taps.map((t) => t.tap_date))];
  const lines = [
    ...(period.length > 4 && dates.length ? [["กรีดแล้ว", `วันที่ ${dateList(dates)}`, `${dates.length} วัน`]] : []),
    ...(skip.total ? [["งดกรีด", skip.reasons.map((r) => `${r.reason === "none" ? "ไม่ระบุ" : skipReasonLabel[r.reason]} ${r.days}`).join(", "), `${skip.total} วัน`]] : []),
    ...(acid.total ? [["หยอดกรดแล้ว", "ไม่นับน้ำยางสด", `${acid.done} จาก ${acid.total} วัน`]] : []),
  ];
  if (!lines.length) return period.length > 4 ? <Empty>เดือนนี้ยังไม่ได้จดวันกรีด</Empty> : null;
  return (
    <dl className="space-y-3">
      {lines.map(([label, note, value]) => (
        <div key={label} className="flex justify-between gap-4 leading-snug"><dt>{label}<span className="block text-sm text-muted">{note}</span></dt><dd className="whitespace-nowrap">{value}</dd></div>
      ))}
    </dl>
  );
}
