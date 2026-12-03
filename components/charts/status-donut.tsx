"use client"

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts"

import { STATUS_CHART_COLOR, type ComplaintStatus } from "@/lib/constants"
import { TOOLTIP_STYLE } from "@/components/charts/chart-panel"

type Slice = { status: ComplaintStatus; count: number }

/** Design.md §16 — status colors come from the same tokens as the badges. */
export function StatusDonut({
  data,
  total,
}: {
  data: Slice[]
  total: number
}) {
  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie
            data={data}
            dataKey="count"
            nameKey="status"
            innerRadius={62}
            outerRadius={88}
            paddingAngle={1}
            strokeWidth={0}
            isAnimationActive={false}
          >
            {data.map((slice) => (
              <Cell key={slice.status} fill={STATUS_CHART_COLOR[slice.status]} />
            ))}
          </Pie>
          <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => [`${value} complaints`, ""]} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-metric-sm tabular text-ink-900">{total}</span>
        <span className="text-meta text-ink-500">Total</span>
      </div>
    </div>
  )
}
