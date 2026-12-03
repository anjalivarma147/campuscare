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
import { PRIORITY_CHART_COLOR, type ComplaintPriority } from "@/lib/constants"

type PriorityCount = { priority: ComplaintPriority; count: number }

/** Design.md §16 — stacked bar using the §3.3 priority colors. */
export function PriorityChart({ data }: { data: PriorityCount[] }) {
  // One row with a key per priority: stacking needs one <Bar> per series,
  // not one <Bar> per data row.
  const row = {
    name: "Complaints",
    ...(Object.fromEntries(data.map((item) => [item.priority, item.count])) as Record<
      ComplaintPriority,
      number
    >),
  }

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={[row]} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 3" />
        <XAxis dataKey="name" tick={AXIS_TICK} tickLine={false} axisLine={false} />
        <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} allowDecimals={false} width={40} />
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        {data.map((item) => (
          <Bar
            key={item.priority}
            dataKey={item.priority}
            stackId="priority"
            name={item.priority}
            fill={PRIORITY_CHART_COLOR[item.priority]}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}
