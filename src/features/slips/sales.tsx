import { DataTable } from "@/components/data-table";
import { Dotted } from "@/components/ui";
import { productLabel } from "@/config/labels";
import { amount, dayMonth, num } from "@/lib/format";
import type { Sale } from "./queries";

// การขายทีละครั้ง จอคอมเป็นตาราง มือถือเป็นรายการ
export function Sales({ sales }: { sales: Sale[] }) {
  return (
    <>
      <DataTable rows={sales} columns={[
        { head: "วันที่", cell: (s) => <span className="whitespace-nowrap">{dayMonth(s.sold_on)}</span> },
        { head: "แปลง", cell: (s) => s.plot.name },
        { head: "ผลผลิต", wide: true, cell: (s) => productLabel[s.product] },
        { head: "กก.", right: true, cell: (s) => num(s.net_kg) },
        { head: "กิโลละ", right: true, cell: (s) => num(s.price_per_kg) },
        { head: "เป็นเงิน", right: true, cell: (s) => <strong>{amount(s.total_amount)}</strong> },
      ]} />
      <ul className="space-y-3 lg:hidden">
        {sales.map((s) => (
          <li key={s.id} className="flex justify-between gap-4 leading-snug">
            <span className="min-w-0 wrap-anywhere">
              {dayMonth(s.sold_on)} {s.plot.name}
              <span className="block text-sm text-muted"><Dotted text={`${productLabel[s.product]} · ${num(s.net_kg, "กก.")} · กิโลละ ${num(s.price_per_kg, "บาท")}`} /></span>
            </span>
            <span className="tabular-nums">{amount(s.total_amount)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
