"use client";

import { Table2, Hash, Type, Calendar } from "lucide-react";

interface ColumnStat {
  name: string;
  type: "numeric" | "text" | "date";
  unique?: number;
  missing?: number;
  mean?: string;
  min?: string;
  max?: string;
}

interface DataSummaryPanelProps {
  columns?: ColumnStat[];
  totalRows?: number;
  totalColumns?: number;
}

const FALLBACK_COLUMNS: ColumnStat[] = [
  { name: "الإيرادات", type: "numeric", unique: 380, missing: 2, mean: "$12,340", min: "$1,200", max: "$45,600" },
  { name: "المنطقة", type: "text", unique: 5, missing: 0 },
  { name: "التاريخ", type: "date", unique: 365, missing: 0 },
  { name: "المستخدمون", type: "numeric", unique: 290, missing: 5, mean: "1,450", min: "120", max: "8,900" },
  { name: "معدل التحويل", type: "numeric", unique: 200, missing: 0, mean: "4.2%", min: "0.8%", max: "12.1%" },
];

const typeIcon = (type: string) => {
  switch (type) {
    case "numeric":
      return <Hash size={12} style={{ color: "#3b82f6" }} />;
    case "date":
      return <Calendar size={12} style={{ color: "#8b5cf6" }} />;
    default:
      return <Type size={12} style={{ color: "#10b981" }} />;
  }
};

const typeLabel = (type: string) => {
  switch (type) {
    case "numeric": return "رقمي";
    case "date": return "تاريخ";
    default: return "نصي";
  }
};

export function DataSummaryPanel({
  columns,
  totalRows = 420,
  totalColumns = 9,
}: DataSummaryPanelProps) {
  const cols = columns ?? FALLBACK_COLUMNS;

  // Count types
  const numericCount = cols.filter((c) => c.type === "numeric").length;
  const textCount = cols.filter((c) => c.type === "text").length;
  const dateCount = cols.filter((c) => c.type === "date").length;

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
          بنية البيانات · {totalColumns} عمود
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
          ملخص الأعمدة
        </h3>
      </div>

      {/* Type Distribution */}
      <div style={{ display: "flex", gap: "var(--space-4)", flexWrap: "wrap" }}>
        {[
          { label: "رقمي", count: numericCount, color: "#3b82f6" },
          { label: "نصي", count: textCount, color: "#10b981" },
          { label: "تاريخ", count: dateCount, color: "#8b5cf6" },
        ].map((t) => (
          <div key={t.label} style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            <div style={{ width: "8px", height: "8px", background: t.color, borderRadius: "1px" }} />
            <span style={{ fontSize: "var(--text-xs)", color: "var(--color-fg-muted)" }}>{t.label}</span>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-xs)", fontWeight: 600 }}>
              {t.count}
            </span>
          </div>
        ))}
      </div>

      {/* Column Table */}
      <div style={{ display: "flex", flexDirection: "column" }}>
        {/* Table Header */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1fr 1fr 1fr",
            gap: "var(--space-2)",
            padding: "var(--space-2) 0",
            borderBottom: "1px solid var(--color-fg)",
          }}
        >
          {["العمود", "النوع", "فريد", "ناقص"].map((h) => (
            <span
              key={h}
              style={{
                fontSize: "var(--text-2xs)",
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: "var(--color-fg-muted)",
              }}
            >
              {h}
            </span>
          ))}
        </div>

        {/* Rows */}
        {cols.map((col) => (
          <div
            key={col.name}
            style={{
              display: "grid",
              gridTemplateColumns: "2fr 1fr 1fr 1fr",
              gap: "var(--space-2)",
              padding: "var(--space-2) 0",
              borderBottom: "1px solid var(--color-border)",
              transition: "background var(--duration-base) var(--ease)",
            }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "var(--color-surface)")}
            onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "transparent")}
          >
            <span style={{ fontSize: "var(--text-sm)", fontWeight: 500, display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
              <Table2 size={12} style={{ color: "var(--color-fg-muted)", flexShrink: 0 }} />
              {col.name}
            </span>
            <span style={{ fontSize: "var(--text-xs)", display: "flex", alignItems: "center", gap: "var(--space-1)" }}>
              {typeIcon(col.type)}
              {typeLabel(col.type)}
            </span>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-xs)" }}>
              {col.unique ?? "—"}
            </span>
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "var(--text-xs)",
                color: (col.missing ?? 0) > 0 ? "#f59e0b" : "#10b981",
                fontWeight: 600,
              }}
            >
              {col.missing ?? 0}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
