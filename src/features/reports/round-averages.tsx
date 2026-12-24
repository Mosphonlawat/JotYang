import { Empty } from "@/components/ui";
import { productLabel } from "@/config/labels";
import { num } from "@/lib/format";
import { averageRounds, type Round } from "./summary";

const oneDecimal = (n: number, unit: string) => num(Math.round(n * 10) / 10, unit);

// ค่าเฉลี่ยต่อหนึ่งรอบขาย แยกตามผลผลิต
export function RoundAverages({ rounds }: { rounds: Round[] }) {
  if (!rounds.length) return <Empty>ปีนี้ยังไม่มีใบเสร็จที่ยืนยันแล้ว</Empty>;
  return (
    <>
      <div className="divide-y divide-line">
        {averageRounds(rounds).map((r) => (
          <div key={r.product} className="py-4 first:pt-0 last:pb-0">
            <h3 className="mb-2 font-semibold">{productLabel[r.product]} <span className="font-normal text-muted">ขาย {r.count} รอบ{r.count > 1 && <> <span className="whitespace-nowrap">เฉลี่ยรอบละ</span></>}</span></h3>
            <dl className="grid grid-cols-[3fr_4fr_5fr] gap-2">
              <Average label="กรีด" value={r.days === null ? "-" : oneDecimal(r.days, "วัน")} />
              <Average label={r.product === "latex" ? "ได้ยางแห้ง" : "ได้ยาง"} value={oneDecimal(r.kg, "กก.")} />
              <Average label="ขายได้" value={num(Math.round(r.amount), "บาท")} />
            </dl>
            {r.days !== null && r.logged < r.count && <p className="mt-2 text-sm text-muted">จำนวนวันเฉลี่ยจาก {r.logged} รอบที่จดวันกรีดไว้</p>}
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted">
        ใบเสร็จของแปลงและผลผลิตเดียวกันในวันเดียวกันนับเป็น 1 รอบ วันกรีดนับเฉพาะวันที่จดเป็นผลผลิตเดียวกัน ตั้งแต่หลังขายรอบก่อนจนถึงวันขาย
      </p>
    </>
  );
}

function Average({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-sm text-muted">{label}</dt><dd className="text-lg leading-snug font-bold">{value}</dd></div>;
}
