"use client";

import { useEffect, useState } from "react";
import { Sidebar } from "../components/Sidebar";
import { TopBar } from "../components/TopBar";
import { Hash, Type, Calendar, Table2, ArrowUpRight, ArrowDownRight, AlertTriangle } from "lucide-react";

interface ColumnInfo {
  name: string;
  type: "numeric" | "text" | "date";
  unique?: number;
  missing: number;
  mean?: string;
  min?: string;
  max?: string;
  std?: string;
}

const SAMPLE_COLUMNS: ColumnInfo[] = [
  { name: "الإيرادات", type: "numeric", unique: 380, missing: 2, mean: "$12,340", min: "$1,200", max: "$45,600", std: "$8,320" },
  { name: "المنطقة", type: "text", unique: 5, missing: 0 },
  { name: "التاريخ", type: "date", unique: 365, missing: 0, min: "2024-01-01", max: "2024-12-31" },
  { name: "المستخدمون", type: "numeric", unique: 290, missing: 5, mean: "1,450", min: "120", max: "8,900", std: "2,100" },
  { name: "معدل التحويل", type: "numeric", unique: 200, missing: 0, mean: "4.2%", min: "0.8%", max: "12.1%", std: "2.3%" },
  { name: "مصدر الزيارة", type: "text", unique: 8, missing: 1 },
  { name: "الجهاز", type: "text", unique: 3, missing: 0 },
  { name: "المدينة", type: "text", unique: 24, missing: 3 },
  { name: "مدة الجلسة (ثانية)", type: "numeric", unique: 340, missing: 0, mean: "222", min: "5", max: "1,800", std: "180" },
];

const typeIcon = (type: string) => {
  switch (type) {
    case "numeric": return <Hash size={14} style={{ color: "#3b82f6" }} />;
    case "date": return <Calendar size={14} style={{ color: "#8b5cf6" }} />;
    default: return <Type size={14} style={{ color: "#10b981" }} />;
  }
};

const typeLabel = (type: string) => {
  switch (type) {
    case "numeric": return "رقمي";
    case "date": return "تاريخ";
    default: return "نصي";
  }
};

export default function DataSummaryPage() {
  const [columns, setColumns] = useState<ColumnInfo[]>(SAMPLE_COLUMNS);
  const [totalRows, setTotalRows] = useState(420);
  const [alerts, setAlerts] = useState<{ type: string; message: string }[]>([]);

  useEffect(() => {
    const savedSummary = localStorage.getItem("dataSummary");
    if (savedSummary) {
      try {
        const s = JSON.parse(savedSummary);
        if (typeof s.row_count === "number") setTotalRows(s.row_count);
        else if (typeof s.rows === "number") setTotalRows(s.rows);
        if (Array.isArray(s.alerts)) {
          setAlerts(s.alerts);
        }
        
        if (Array.isArray(s.columns_profile) && s.columns_profile.length > 0) {
          const parsedCols: ColumnInfo[] = s.columns_profile.map((c: Record<string, unknown>) => {
            const st = c.stats as Record<string, number> | undefined;
            const typeCat = c.type_category === "numeric" ? "numeric" : c.type_category === "date" ? "date" : "text";
            return {
              name: String(c.name ?? ""),
              type: typeCat,
              unique: typeof c.unique_count === "number" ? c.unique_count : undefined,
              missing: typeof c.missing_before === "number" ? c.missing_before : (typeof c.missing_after === "number" ? c.missing_after : 0),
              mean: st?.mean !== undefined ? Number(st.mean).toLocaleString("en-US", { maximumFractionDigits: 2 }) : undefined,
              min: st?.min !== undefined ? Number(st.min).toLocaleString("en-US", { maximumFractionDigits: 2 }) : (c.min_date ? String(c.min_date) : undefined),
              max: st?.max !== undefined ? Number(st.max).toLocaleString("en-US", { maximumFractionDigits: 2 }) : (c.max_date ? String(c.max_date) : undefined),
              std: st?.std !== undefined ? Number(st.std).toLocaleString("en-US", { maximumFractionDigits: 2 }) : undefined,
            };
          });
          setColumns(parsedCols);
        } else if (s.columns && typeof s.columns === "object") {
          const parsedCols = Object.entries(s.columns).map(([name, dtype]) => {
            const typeStr = String(dtype).toLowerCase();
            const type = (typeStr.includes("int") || typeStr.includes("float") || typeStr.includes("number")) ? "numeric"
                       : (typeStr.includes("datetime") || typeStr.includes("date")) ? "date" : "text";
            const stats = s.numeric_stats?.[name];
            return {
              name,
              type: type as "numeric" | "text" | "date",
              unique: undefined,
              missing: 0,
              mean: stats?.mean !== undefined ? String(stats.mean) : undefined,
              min: stats?.min !== undefined ? String(stats.min) : undefined,
              max: stats?.max !== undefined ? String(stats.max) : undefined,
            };
          });
          setColumns(parsedCols);
        }
      } catch { /* ignore */ }
    }
  }, []);

  const numericCols = columns.filter((c) => c.type === "numeric");
  const textCols = columns.filter((c) => c.type === "text");
  const dateCols = columns.filter((c) => c.type === "date");
  const totalMissing = columns.reduce((acc, c) => acc + c.missing, 0);

  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        overflow: "hidden",
        background: "var(--color-bg)",
        color: "var(--color-fg)",
        fontFamily: "var(--font-sans)",
      }}
    >
      <Sidebar />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <TopBar />
        <main style={{ flex: 1, overflowY: "auto", padding: "var(--space-8)" }}>
          <div
            style={{
              maxWidth: "1200px",
              margin: "0 auto",
              display: "flex",
              flexDirection: "column",
              gap: "var(--space-12)",
            }}
          >
            {/* Page Header */}
            <div style={{ borderBottom: "1px solid var(--color-border)", paddingBottom: "var(--space-4)" }}>
              <h1
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: "var(--text-2xl)",
                  fontWeight: 700,
                  lineHeight: 1.2,
                  marginBottom: "var(--space-2)",
                }}
              >
                ملخص البيانات
              </h1>
              <p style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)" }}>
                تفاصيل كاملة عن بنية بياناتك وإحصائيات كل عمود.
              </p>
            </div>

            {/* Overview Cards */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "var(--space-4)" }}>
              {[
                { label: "إجمالي الصفوف", value: totalRows.toLocaleString("ar-SA"), color: "var(--color-fg)" },
                { label: "الأعمدة الرقمية", value: numericCols.length.toString(), color: "#3b82f6" },
                { label: "الأعمدة النصية", value: textCols.length.toString(), color: "#10b981" },
                { label: "القيم الناقصة", value: totalMissing.toString(), color: totalMissing > 0 ? "#f59e0b" : "#10b981" },
              ].map((card) => (
                <div
                  key={card.label}
                  style={{
                    padding: "var(--space-6)",
                    borderBottom: "2px solid var(--color-border)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "var(--space-2)",
                    transition: "border-color 0.2s var(--ease)",
                  }}
                  onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.borderBottomColor = card.color)}
                  onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.borderBottomColor = "var(--color-border)")}
                >
                  <span style={{ fontSize: "var(--text-2xs)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--color-fg-muted)" }}>
                    {card.label}
                  </span>
                  <span style={{ fontFamily: "var(--font-serif)", fontSize: "var(--text-2xl)", fontWeight: 700, color: card.color }}>
                    {card.value}
                  </span>
                </div>
              ))}
            </div>

            {/* Columns Detail Table */}
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
              <h2
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: "var(--text-xl)",
                  fontWeight: 700,
                }}
              >
                تفاصيل الأعمدة
              </h2>

              {/* Table */}
              <div style={{ overflowX: "auto" }}>
                {/* Header */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr 1fr 1fr",
                    gap: "var(--space-2)",
                    padding: "var(--space-3) 0",
                    borderBottom: "2px solid var(--color-fg)",
                  }}
                >
                  {["اسم العمود", "النوع", "القيم الفريدة", "القيم الناقصة", "المتوسط", "الأدنى", "الأقصى"].map((h) => (
                    <span
                      key={h}
                      style={{
                        fontSize: "var(--text-2xs)",
                        fontWeight: 600,
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                        color: "var(--color-fg-muted)",
                      }}
                    >
                      {h}
                    </span>
                  ))}
                </div>

                {/* Rows */}
                {columns.map((col) => (
                  <div
                    key={col.name}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr 1fr 1fr",
                      gap: "var(--space-2)",
                      padding: "var(--space-3) 0",
                      borderBottom: "1px solid var(--color-border)",
                      transition: "background 0.15s var(--ease)",
                    }}
                    onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "var(--color-surface)")}
                    onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "transparent")}
                  >
                    <span style={{ fontSize: "var(--text-sm)", fontWeight: 500, display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                      <Table2 size={13} style={{ color: "var(--color-fg-muted)", flexShrink: 0 }} />
                      {col.name}
                    </span>
                    <span style={{ fontSize: "var(--text-sm)", display: "flex", alignItems: "center", gap: "var(--space-1)" }}>
                      {typeIcon(col.type)}
                      {typeLabel(col.type)}
                    </span>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-sm)" }}>{col.unique}</span>
                    <span
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: "var(--text-sm)",
                        color: col.missing > 0 ? "#f59e0b" : "#10b981",
                        fontWeight: 600,
                        display: "flex",
                        alignItems: "center",
                        gap: "var(--space-1)",
                      }}
                    >
                      {col.missing > 0 && <AlertTriangle size={12} />}
                      {col.missing}
                    </span>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-sm)", color: "var(--color-fg-muted)" }}>
                      {col.mean ?? "—"}
                    </span>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-sm)", color: "var(--color-fg-muted)" }}>
                      {col.min ?? "—"}
                    </span>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-sm)", color: "var(--color-fg-muted)" }}>
                      {col.max ?? "—"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Outlier Detection */}
            <div
              style={{
                padding: "var(--space-6)",
                border: "1px solid var(--color-border)",
                display: "flex",
                flexDirection: "column",
                gap: "var(--space-3)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                <AlertTriangle size={14} style={{ color: alerts.length > 0 ? "#f59e0b" : "#10b981" }} />
                <span
                  style={{
                    fontSize: "var(--text-2xs)",
                    fontWeight: 600,
                    textTransform: "uppercase",
                    color: "var(--color-fg-muted)",
                  }}
                >
                  كشف القيم الشاذة
                </span>
              </div>
              {alerts.length > 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                  {alerts.map((alert, idx) => (
                    <p key={idx} style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)", lineHeight: 1.7, margin: 0 }}>
                      • {alert.message}
                    </p>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)", lineHeight: 1.7, margin: 0 }}>
                  لم يتم رصد أي قيم شاذة حرجة في هذا الملف؛ توزيع البيانات سليم.
                </p>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
