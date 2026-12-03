"use client"

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { AXIS_TICK, TOOLTIP_STYLE } from "@/components/charts/chart-panel"

type Point = { date: string; label: string; count: number }

/** Design.md §16 — 2 px brand line, 8% area fill, dots only on hover. */
export function VolumeChart({ data }: { data: Point[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 3" />
        <XAxis
          dataKey="label"
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          minTickGap={24}
        />
        <YAxis
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          allowDecimals={false}
          width={40}
        />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          labelStyle={{ color: "var(--ink-500)" }}
          formatter={(value) => [`${value} complaints`, "Filed"]}
        />
        <Area
          type="monotone"
          dataKey="count"
          stroke="var(--brand-700)"
          strokeWidth={2}
          fill="var(--brand-700)"
          fillOpacity={0.08}
          dot={false}
          activeDot={{ r: 4, strokeWidth: 0, fill: "var(--brand-700)" }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
