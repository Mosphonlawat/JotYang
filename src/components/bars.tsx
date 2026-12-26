import { num, whole } from "@/lib/format";

type Bar = { label: string; value: number | null }; // value ว่าง = ไม่มีข้อมูล เว้นช่องไว้
type Props = { title: string; bars: Bar[]; mark: number; hint?: [string, string] };

// ตัวเลขบนแท่งต้องสั้นพอดีช่อง หลักล้านจึงย่อหน่วย
const short = (n: number) => (Math.abs(n) >= 1_000_000 ? `${num(n / 1_000_000)}\u00a0ล้าน` : whole(n));

// กราฟแท่งจำนวนเงิน ขึ้นตั้งแต่มีข้อมูลเดือนเดียว ขาดทุนแท่งห้อยใต้เส้น วาดเสร็จจากเซิร์ฟเวอร์ มือถือไม่ต้องโหลดโค้ดกราฟ
// mark = แท่งที่เน้น, hint = ข้อความในที่ว่างเมื่อมีแท่งเดียว แท่งเกิน 6 แท่งบนจอแคบบอกตัวเลขเฉพาะแท่งที่เน้น
export function Bars({ title, bars, mark, hint }: Props) {
  const values = bars.flatMap((b) => b.value ?? []);
  const top = Math.max(0, ...values), bottom = Math.min(0, ...values), range = top - bottom || 1;
  const part = (n: number) => `${(Math.abs(n) / range) * 100}%`;
  const many = bars.length > 6, edge = many ? "px-4" : ""; // 12 แท่งแคบกว่าตัวเลข เว้นขอบไว้ให้แท่งแรกกับแท่งสุดท้าย
  const named = bars.flatMap((b) => (b.value === null ? [] : `${b.label} ${whole(b.value)} บาท`));

  return (
    <div role="img" aria-label={`${title}: ${named.join(", ")}${hint ? ` ${hint.join(" ")}` : ""}`} className="@container">
      <div className={`pt-8 ${bottom < 0 ? "pb-8" : ""}`}>
        <div className={`relative flex h-36 lg:h-48 ${edge}`}>
          {bars.map(({ label, value }, i) => {
            if (value === null) return <span key={label} className="flex-1" />;
            const on = i === mark, loss = value < 0;
            return (
              <span key={label} title={`${label} ${whole(value)} บาท`} className="relative flex-1">
                <span className={`absolute inset-x-[13%] mx-auto min-h-1 max-w-14 ${loss ? `rounded-b-lg ${on ? "bg-out" : "bg-out/40"}` : `rounded-t-lg ${on ? "bg-brand" : "bg-soft"}`}`}
                  style={{ [loss ? "top" : "bottom"]: part(loss ? top : bottom), height: part(value) }} />
                <span className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap tabular-nums ${loss ? "mt-0.5" : "mb-0.5"} ${on ? "text-sm font-bold" : `text-xs text-muted ${many ? "@max-3xl:hidden" : ""}`}`}
                  style={{ [loss ? "top" : "bottom"]: part(loss ? top - value : value - bottom) }}>{short(value)}</span>
              </span>
            );
          })}
          <span className="absolute inset-x-0 -mt-px h-0.5 rounded bg-line" style={{ top: part(top) }} />
          {hint && <span className="absolute inset-y-0 left-0 flex w-5/6 flex-col items-center justify-center px-2 text-center leading-snug"><strong className="font-semibold">{hint[0]}</strong><span className="text-sm text-muted">{hint[1]}</span></span>}
        </div>
      </div>
      <div className={`mt-1.5 flex text-center text-sm text-muted ${edge}`}>
        {bars.map((b, i) => <span key={b.label} className={`flex w-0 flex-1 justify-center whitespace-nowrap ${many && i % 2 !== mark % 2 ? "@max-md:invisible" : ""} ${i === mark ? "font-bold text-ink" : ""}`}>{b.label}</span>)}
      </div>
    </div>
  );
}
