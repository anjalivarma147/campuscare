"use client"

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { AXIS_TICK, TOOLTIP_STYLE } from "@/components/charts/chart-panel"

type Point = { date: string; label: string; days: number | null }

/** Design.md §16 — resolution-time trend with a dashed 3-day target line. */
export function ResolutionChart({ data }: { data: Point[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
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
          unit=" d"
          width={48}
        />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          formatter={(value) => [`${value} days`, "Avg. resolution"]}
        />
        <ReferenceLine y={3} stroke="var(--warning-600)" strokeDasharray="4 4" />
        <Line
          type="monotone"
          dataKey="days"
          name="Avg. resolution"
          stroke="var(--brand-700)"
          strokeWidth={2}
          dot={false}
          connectNulls={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
