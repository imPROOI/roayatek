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
  detail?: string;
}

interface RadarSectionProps {
  data?: RadarDataPoint[];
  title?: string;
  label?: string;
  id?: string;
}

const FALLBACK_DATA: RadarDataPoint[] = [
  { subject: "اكتمال البيانات", value: 92, fullMark: 100 },
  { subject: "تفرد السجلات", value: 88, fullMark: 100 },
  { subject: "سلامة التوزيع", value: 85, fullMark: 100 },
  { subject: "اتساق البنية", value: 95, fullMark: 100 },
  { subject: "الشمولية التحليلية", value: 84, fullMark: 100 },
  { subject: "الموثوقية الكلية", value: 89, fullMark: 100 },
];

const tooltipStyle: React.CSSProperties = {
  backgroundColor: "var(--color-bg)",
  border: "1px solid var(--color-border-strong)",
  borderRadius: 0,
  fontSize: "12px",
  color: "var(--color-fg)",
  fontFamily: "var(--font-sans)",
};

export function RadarSection({
  data,
  title = "منظور جودة البيانات 360°",
  label = "تقييم الجودة المنهجي · 6 محاور",
  id = "chart-radar",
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
            letterSpacing: "normal",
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
            lineHeight: 1.2,
            letterSpacing: "normal",
            color: "var(--color-fg)",
          }}
        >
          {title}
        </h3>
      </div>

      {/* Chart */}
      <div id={id} style={{ height: "280px", width: "100%", direction: "ltr" }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={chartData} cx="50%" cy="50%" outerRadius="72%">
            <PolarGrid stroke="var(--color-border)" strokeOpacity={0.8} />
            <PolarAngleAxis
              dataKey="subject"
              tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
              tickLine={false}
            />
            <Radar
              name="النسبة (%)"
              dataKey="value"
              stroke="#4f46e5"
              fill="#4f46e5"
              fillOpacity={0.18}
              strokeWidth={2}
              isAnimationActive={false}
              dot={{ r: 3.5, fill: "#4f46e5", strokeWidth: 0 }}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value: unknown) => [`${value}%`, "النتيجة"]}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Legend */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, 1fr)",
          gap: "var(--space-2) var(--space-4)",
        }}
      >
        {chartData.map((d) => (
          <div
            key={d.subject}
            title={d.detail}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "var(--space-1) 0",
              borderBottom: "1px dashed var(--color-border)",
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
                color: d.value >= 80 ? "#10b981" : d.value >= 65 ? "#f59e0b" : "#ef4444",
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
