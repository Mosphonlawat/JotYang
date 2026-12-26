import { useId } from "react";

export type Point = { label: string; value: number | null; text: string }; // value ว่าง = ไม่มีข้อมูล เส้นขาดช่วงตรงนั้น
type XY = [x: number, y: number];

// เส้นโค้งผ่านทุกจุด ไม่โค้งเลยค่าจริงขึ้นไปหรือลงมา
function pathOf(p: XY[]) {
  const slope = p.map(([, y], i) => {
    if (!i || i === p.length - 1) return 0;
    const before = y - p[i - 1][1], after = p[i + 1][1] - y;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after) / 3;
  });
  return p.slice(1).reduce((d, [x, y], i) => {
    const [x0, y0] = p[i], third = (x - x0) / 3;
    return `${d}C${x0 + third} ${y0 + slope[i]} ${x - third} ${y - slope[i + 1]} ${x} ${y}`;
  }, `M${p[0].join(" ")}`);
}

// กราฟเส้น วาดเสร็จจากเซิร์ฟเวอร์ มือถือไม่ต้องโหลดโค้ดกราฟ เส้นยืดตามความกว้างจอ แต่ตัวหนังสือขนาดเท่าเดิม
// mark = จุดที่เน้น, area = ระบายใต้เส้นและให้แกนเริ่มที่ 0 (ใช้กับจำนวนเงิน)
export function Curve({ points, mark, area, title }: { points: Point[]; mark: number; area?: boolean; title: string }) {
  const id = useId();
  const values = points.flatMap((p) => p.value ?? []);
  if (area) values.push(0);
  const bottom = Math.min(...values), range = Math.max(...values) - bottom;
  const xOf = (i: number) => ((i + 0.5) / points.length) * 100, yOf = (v: number) => (range ? 92 - ((v - bottom) / range) * 88 : 50);
  const runs: XY[][] = [];
  points.forEach((p, i) => {
    if (p.value === null) return;
    if (!i || points[i - 1].value === null) runs.push([]);
    runs.at(-1)!.push([xOf(i), yOf(p.value)]);
  });
  const spot = points[mark].value === null ? null : { x: xOf(mark), y: yOf(points[mark].value) };

  return (
    <div role="img" aria-label={`${title}: ${points.filter((p) => p.value !== null).map((p) => `${p.label} ${p.text}`).join(", ")}`} className="@container pt-12">
      <div className="relative h-32 lg:h-48">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible stroke-brand" fill="none" strokeWidth="3" strokeLinecap="round">
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--color-brand)" stopOpacity="0.24" /><stop offset="1" stopColor="var(--color-brand)" stopOpacity="0" /></linearGradient>
          {runs.map((run) => {
            const line = pathOf(run);
            return (
              <g key={run[0][0]}>
                {area && run.length > 1 && <path d={`${line}V${yOf(0)}H${run[0][0]}Z`} fill={`url(#${id})`} stroke="none" />}
                {/* เดือนเดียวโดด ๆ วาดเป็นจุด */}
                <path d={run.length > 1 ? line : `${line}h0`} strokeWidth={run.length > 1 ? 3 : 8} vectorEffect="non-scaling-stroke" />
              </g>
            );
          })}
        </svg>
        {spot && (
          <>
            <span className="absolute size-4 -translate-1/2 rounded-full border-[3.5px] border-brand bg-white" style={{ left: `${spot.x}%`, top: `${spot.y}%` }} />
            <span className="absolute -mt-4.5 size-3 -translate-x-1/2 -translate-y-full rotate-45 bg-brand" style={{ left: `${spot.x}%`, top: `${spot.y}%` }} />
            <span className="absolute -mt-5 -translate-x-1/2 -translate-y-full rounded-xl bg-brand px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap text-white tabular-nums"
              style={{ left: `clamp(2.5rem, ${spot.x}%, 100% - 2.5rem)`, top: `${spot.y}%` }}>{points[mark].text}</span>
          </>
        )}
        {/* ชี้เมาส์ที่เดือนไหนเห็นยอดของเดือนนั้น */}
        <span className="absolute inset-0 flex">{points.map((p) => <span key={p.label} className="flex-1" title={p.value === null ? undefined : `${p.label} ${p.text}`} />)}</span>
      </div>
      <div className="mt-1 flex text-center text-xs text-muted" aria-hidden>
        {points.map((p, i) => <span key={p.label} className={`flex w-0 flex-1 justify-center whitespace-nowrap ${points.length > 6 && i % 2 !== mark % 2 ? "@max-md:invisible" : ""} ${i === mark ? "font-semibold text-ink" : ""}`}>{p.label}</span>)}
      </div>
    </div>
  );
}
