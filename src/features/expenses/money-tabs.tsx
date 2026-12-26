"use client";

import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Fragment, useState } from "react";

const sides = {
  in: { label: "เงินเข้า", icon: ArrowDownLeft, fill: "bg-brand text-white", frame: "border-brand" },
  out: { label: "เงินออก", icon: ArrowUpRight, fill: "bg-out text-white", frame: "border-out" },
};
export type Side = keyof typeof sides;

// มือถือสลับดูทีละฝั่ง คอมเห็นเงินเข้ากับเงินออกคู่กัน
export function MoneyTabs({ start, ...content }: { start: Side } & Record<Side, React.ReactNode>) {
  const [tab, setTab] = useState(start);
  const head = "row-start-1 h-16 items-center justify-center gap-2.5 rounded-t-3xl text-lg font-semibold";
  return (
    <div className="grid grid-cols-2 gap-x-1.5 lg:gap-x-6">
      {(["in", "out"] as const).map((key) => {
        const { label, icon: Icon, fill, frame } = sides[key], title = <><Icon size={22} aria-hidden />{label}</>;
        return (
          <Fragment key={key}>
            <button type="button" aria-pressed={tab === key} onClick={() => setTab(key)} className={`flex lg:hidden ${head} ${tab === key ? fill : "bg-tile text-muted"}`}>{title}</button>
            <h2 className={`hidden lg:flex ${head} ${fill}`}>{title}</h2>
            <section aria-label={label} className={`row-start-2 min-w-0 rounded-b-3xl border-2 p-3.5 max-lg:col-span-2 lg:p-5 ${frame} ${tab === key ? "" : "max-lg:hidden"}`}>{content[key]}</section>
          </Fragment>
        );
      })}
    </div>
  );
}
