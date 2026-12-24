type Item = { label: string; value: number; text: string };

// แถบแนวนอนเทียบขนาด ตัวเลขแสดงครบทุกแถว ไม่ต้องแตะดู
// stacked = ชื่อกับตัวเลขอยู่บรรทัดบน แถบอยู่บรรทัดล่าง ใช้เมื่อชื่อยาว
export function BarList({ items, stacked }: { items: Item[]; stacked?: boolean }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  const bar = (value: number, scale: number) => value > 0 && (
    <span className="block h-3 shrink-0 rounded-r bg-brand" style={{ width: `${(value / max) * scale}%` }} aria-hidden />
  );
  return (
    <ul className={stacked ? "space-y-4" : "space-y-1.5"}>
      {items.map((i) => stacked ? (
        <li key={i.label}>
          <span className="mb-1 flex justify-between gap-3"><span className="min-w-0 wrap-anywhere">{i.label}</span><span className="font-semibold whitespace-nowrap tabular-nums">{i.text}</span></span>
          {bar(i.value, 100)}
        </li>
      ) : (
        <li key={i.label} className="flex items-center gap-3">
          <span className="w-11 shrink-0 text-sm text-muted">{i.label}</span>
          <span className="flex min-w-0 flex-1 items-center gap-2">{bar(i.value, 75)}<span className={`text-sm whitespace-nowrap ${i.value ? "font-semibold" : "text-muted"}`}>{i.text}</span></span>
        </li>
      ))}
    </ul>
  );
}
