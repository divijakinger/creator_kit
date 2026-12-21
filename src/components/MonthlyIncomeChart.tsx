"use client";

import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { formatINR, formatINRCompact } from "@/lib/format";

export interface MonthlyChartDatum {
  month: string;
  locked: number;
  received: number;
}

export function MonthlyIncomeChart({ data }: { data: MonthlyChartDatum[] }) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 6, left: -14, bottom: 0 }} barGap={2}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)" />
          <XAxis
            dataKey="month"
            tick={{ fontSize: 11, fill: "var(--ink-muted)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => formatINRCompact(Number(v))}
            tick={{ fontSize: 11, fill: "var(--ink-muted)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--surface-muted)", opacity: 0.6 }}
            contentStyle={{
              backgroundColor: "var(--surface-raised)",
              borderColor: "var(--line)",
              borderRadius: "12px",
              fontSize: "12px",
              color: "var(--ink)",
            }}
            formatter={(value: number, name: string) => [
              formatINR(value),
              name === "received" ? "Received" : "Locked",
            ]}
          />
          <Bar dataKey="locked" fill="#818CF8" radius={[6, 6, 0, 0]} maxBarSize={22} />
          <Bar dataKey="received" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
