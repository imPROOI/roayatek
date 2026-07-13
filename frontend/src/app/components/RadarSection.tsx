"use client";

import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

interface RadarDataPoint {
  subject: string;
  value: number;
  fullMark?: number;
}

interface RadarSectionProps {
  data?: RadarDataPoint[];
  title?: string;
  label?: string;
}

const FALLBACK_DATA: RadarDataPoint[] = [
  { subject: "الاكتمال", value: 92, fullMark: 100 },
  { subject: "الدقة", value: 88, fullMark: 100 },
  { subject: "الاتساق", value: 76, fullMark: 100 },
  { subject: "التحديث", value: 95, fullMark: 100 },
  { subject: "الشمولية", value: 84, fullMark: 100 },
  { subject: "الموثوقية", value: 91, fullMark: 100 },
];

const tooltipStyle: React.CSSProperties = {
  backgroundColor: "var(--color-bg)",
  border: "1px solid var(--color-border-strong)",
  borderRadius: 0,
  fontSize: "12px",
  color: "var(--color-fg)",
  fontFamily: "var(--font-mono)",
};

export function RadarSection({
  data,
  title = "منظور 360°",
  label = "جودة البيانات · تقييم شامل",
}: RadarSectionProps) {
  const chartData = data ?? FALLBACK_DATA;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
      {/* Header */}
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
        <span
          style={{
            fontSize: "var(--text-2xs)",
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0.12em",
            color: "var(--color-fg-muted)",
          }}
        >
          {label}
        </span>
        <h3
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "var(--text-xl)",
            fontWeight: 700,
            lineHeight: 1.1,
            color: "var(--color-fg)",
          }}
        >
          {title}
        </h3>
      </div>

      {/* Chart */}
      <div style={{ height: "280px", width: "100%", direction: "ltr" }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={chartData} cx="50%" cy="50%" outerRadius="75%">
            <PolarGrid stroke="var(--color-border)" strokeOpacity={0.8} />
            <PolarAngleAxis
              dataKey="subject"
              tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
              tickLine={false}
            />
            <Radar
              name="القيمة"
              dataKey="value"
              stroke="var(--color-fg)"
              fill="var(--color-fg)"
              fillOpacity={0.08}
              strokeWidth={1.5}
              dot={{ r: 3, fill: "var(--color-fg)", strokeWidth: 0 }}
            />
            <Tooltip contentStyle={tooltipStyle} />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Legend */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: "var(--space-2)",
        }}
      >
        {chartData.map((d) => (
          <div
            key={d.subject}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "var(--space-1) 0",
            }}
          >
            <span style={{ fontSize: "var(--text-xs)", color: "var(--color-fg-muted)" }}>
              {d.subject}
            </span>
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "var(--text-xs)",
                fontWeight: 600,
                color: d.value >= 80 ? "var(--color-fg)" : "#f59e0b",
              }}
            >
              {d.value}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
