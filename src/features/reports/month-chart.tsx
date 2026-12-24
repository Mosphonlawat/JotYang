"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { baht, shortMonths } from "@/lib/format";
import type { MonthRow } from "@/types";

export function MonthChart({ data }: { data: MonthRow[] }) {
  const chart = data.map((r) => ({ name: shortMonths[r.month - 1], รายรับ: Number(r.income), "ค่าจ้าง + รายจ่าย": Number(r.wages) + Number(r.expense) }));
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chart} margin={{ left: 0, right: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--color-line)" />
          <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={13} />
          <YAxis tickLine={false} axisLine={false} fontSize={13} width={60} tickFormatter={(v: number) => v.toLocaleString("th-TH")} />
          <Tooltip itemSorter={() => 0} formatter={(v) => baht(Number(v))} cursor={{ fill: "var(--color-wash)" }}
            itemStyle={{ color: "var(--color-ink)" }} contentStyle={{ borderRadius: 12, borderColor: "var(--color-line)" }} />
          <Legend itemSorter={null} formatter={(name) => <span className="text-ink">{name}</span>} />
          <Bar dataKey="รายรับ" fill="var(--color-brand)" maxBarSize={24} radius={[4, 4, 0, 0]} />
          <Bar dataKey="ค่าจ้าง + รายจ่าย" fill="#b9770e" maxBarSize={24} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
