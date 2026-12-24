import { Dotted } from "@/components/ui";
import { baht } from "@/lib/format";

export type Entry = { key: string; date: string; title: string; detail: string; amount: number; actions?: React.ReactNode };

// รายการเงินเข้าหรือเงินออก
export function Entries({ rows, sign }: { rows: Entry[]; sign: "+" | "-" }) {
  return (
    <ul className="-my-1 divide-y divide-line">
      {rows.map((r) => (
        <li key={r.key} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-3">
          <div className="min-w-36 flex-1 leading-snug">
            <p className="font-semibold wrap-anywhere">{r.title}</p>
            <p className="text-sm text-muted wrap-anywhere"><Dotted text={r.detail} /></p>
          </div>
          <span className={`font-bold whitespace-nowrap tabular-nums ${sign === "+" ? "text-good" : ""}`}>{sign}{baht(r.amount)}</span>
          {r.actions && <div className="compact flex w-full gap-2 sm:w-auto lg:w-full 2xl:w-auto">{r.actions}</div>}
        </li>
      ))}
    </ul>
  );
}
