"use client";

import { useState } from "react";

type Side = { label: string; total: string; content: React.ReactNode };

// คอมเห็นรายรับกับรายจ่ายคู่กัน มือถือสลับดูทีละฝั่ง
export function MoneyTabs({ start, income, expense }: { start: "income" | "expense"; income: Side; expense: Side }) {
  const [tab, setTab] = useState(start);
  const sides = [["income", income], ["expense", expense]] as const;
  return (
    <>
      <div role="group" aria-label="เลือกรายรับหรือรายจ่าย" className="grid grid-cols-2 gap-1 rounded-3xl bg-white p-1.5 shadow-soft lg:hidden">
        {sides.map(([key, side]) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}
            className={`min-h-14 rounded-[1.2rem] px-2 leading-snug ${tab === key ? "bg-brand text-white" : "text-muted"}`}>
            <span className="block font-semibold">{side.label}</span>
            <span className="block text-sm tabular-nums">{side.total}</span>
          </button>
        ))}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {sides.map(([key, side]) => <div key={key} className={`min-w-0 space-y-4 ${tab === key ? "" : "max-lg:hidden"}`}>{side.content}</div>)}
      </div>
    </>
  );
}
