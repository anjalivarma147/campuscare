"use client"

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { AXIS_TICK, TOOLTIP_STYLE } from "@/components/charts/chart-panel"

type CategoryCount = { name: string; count: number }

/** Design.md §16 — horizontal bars, single brand hue, value labels at bar end. */
export function CategoryChart({ data }: { data: CategoryCount[] }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(200, data.length * 36)}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 32, bottom: 0, left: 8 }}>
        <CartesianGrid horizontal={false} stroke="var(--line)" strokeDasharray="3 3" />
        <XAxis type="number" tick={AXIS_TICK} tickLine={false} axisLine={false} allowDecimals={false} />
        <YAxis
          type="category"
          dataKey="name"
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          width={110}
        />
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => [`${value} complaints`, "Filed"]} />
        <Bar
          dataKey="count"
          fill="var(--brand-700)"
          radius={[0, 3, 3, 0]}
          label={{ position: "right", fill: "var(--ink-500)", fontSize: 12 }}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}
