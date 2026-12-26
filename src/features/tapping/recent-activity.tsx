import Link from "@/components/link";
import { Card } from "@/components/ui";
import { dayMonth, whenText } from "@/lib/format";
import type { TappingLog } from "@/types";
import { logText } from "./log-text";

// ใครจดหรือแก้อะไรในปฏิทิน แปลงไหน กี่โมง
export function RecentActivity({ role, me, log }: { role: "owner" | "tapper"; me: string; log: TappingLog[] }) {
  if (!log.length) return null;
  return (
    <Card title="ล่าสุดในสวน">
      <ul className="-my-1 divide-y divide-line">
        {log.map((l) => (
          <li key={l.id}>
            <Link href={`/${role}/tapping?${l.tap_date ? `month=${l.tap_date.slice(0, 7)}&day=${l.tap_date}&` : ""}plot=${l.plot_id}`} className="flex items-baseline justify-between gap-4 py-2.5 leading-snug">
              <span className="min-w-0 wrap-anywhere">
                <strong className="font-semibold">{l.actor_id === me ? "คุณ" : l.actor_name}</strong> {logText(l)}
                <span className="block text-sm text-muted">{l.plot.name}{l.tap_date && <> <span className="inline-block">วันที่ {dayMonth(l.tap_date)}</span></>}</span>
              </span>
              <span className="shrink-0 text-sm text-muted">{whenText(l.created_at)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
