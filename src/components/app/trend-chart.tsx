"use client";

import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TrendPoint } from "@/lib/queries";

const fmt = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export function TrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <figure>
      <div className="h-64 w-full">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
            <CartesianGrid stroke="var(--color-line)" vertical={false} />
            <XAxis dataKey="date" tickFormatter={fmt} tick={{ fill: "var(--color-muted)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fill: "var(--color-muted)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <Tooltip
              labelFormatter={(d) => fmt(String(d))}
              contentStyle={{ borderRadius: 12, border: "1px solid var(--color-line)", fontSize: 13 }}
            />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
            <Line connectNulls type="monotone" dataKey="interview" name="Interview" stroke="var(--color-brand-500)" strokeWidth={2.5} dot={{ r: 3.5 }} />
            <Line connectNulls type="monotone" dataKey="presentation" name="Presentation" stroke="var(--color-teal-500)" strokeWidth={2.5} dot={{ r: 3.5 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">
        Overall scores over time: {data.map((d) => `${fmt(d.date)} ${d.interview != null ? `interview ${d.interview}` : `presentation ${d.presentation}`}`).join("; ")}
      </figcaption>
    </figure>
  );
}
