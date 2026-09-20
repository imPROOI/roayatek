"use client";

import { useEffect, useState, useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, PieChart, Pie, Cell,
} from "recharts";
import { AlertTriangle } from "lucide-react";

import { Sidebar }            from "../components/Sidebar";
import { TopBar }             from "../components/TopBar";
import { KpiCard }            from "../components/KpiCard";
import { ChartCard }          from "../components/ChartCard";
import { InsightPanel }       from "../components/InsightPanel";
import { StatusStrip }        from "../components/StatusStrip";
import { RadarSection }       from "../components/RadarSection";
import { DataSummaryPanel }   from "../components/DataSummaryPanel";
import { ActivityTimeline }   from "../components/ActivityTimeline";
import { ExportPdfButton }    from "../components/ExportPdfButton";
import { ExportMenu }         from "../components/ExportMenu";
import { generateAnalystReport } from "../utils/reportGenerator";
import { exportChartAsPng }   from "../utils/exportChart";

/* ── Fallback mock data ──────────────────────────────────── */
const FALLBACK_AREA = [
  { name: "يناير", value: 4000 }, { name: "فبراير", value: 3000 },
  { name: "مارس", value: 5000 }, { name: "أبريل", value: 2780 },
  { name: "مايو", value: 5890 }, { name: "يونيو", value: 7200 },
  { name: "يوليو", value: 8900 },
];
const FALLBACK_BAR = [
  { name: "الإثنين", value: 2400 }, { name: "الثلاثاء", value: 1398 },
  { name: "الأربعاء", value: 9800 }, { name: "الخميس", value: 3908 },
  { name: "الجمعة", value: 4800 }, { name: "السبت", value: 3800 },
  { name: "الأحد", value: 4300 },
];
const FALLBACK_PIE = [
  { name: "كمبيوتر", value: 400, pct: "40%" },
  { name: "جوال",  value: 300, pct: "30%" },
  { name: "جهاز لوحي",  value: 300, pct: "30%" },
];
const FALLBACK_COLORS = ["#4f46e5", "#8b5cf6", "#ec4899", "#f43f5e", "#f59e0b"];

const SPARK_DATA_1 = [3, 5, 4, 7, 6, 8, 9, 11, 10, 12];
const SPARK_DATA_2 = [2, 4, 3, 5, 7, 6, 8, 9, 10, 12];
const SPARK_DATA_3 = [1, 2, 3, 2, 4, 3, 5, 4, 6, 5];
const SPARK_DATA_4 = [8, 7, 9, 6, 8, 10, 9, 11, 10, 13];

const tooltipStyle: React.CSSProperties = {
  backgroundColor: "var(--color-bg)",
  border: "1px solid var(--color-border-strong)",
  borderRadius: 0,
  fontSize: "12px",
  color: "var(--color-fg)",
  fontFamily: "var(--font-mono)",
};

/* ── Types ───────────────────────────────────────────────── */
interface KpiData {
  title: string;
  value: string;
  trend: string;
  trendUp: boolean;
}
interface ChartDataSet {
  label: string;
  title: string;
  data: { name: string; value: number; pct?: string }[];
  colors?: string[];
}
interface AiInsights {
  insights?: string;
  recommended_kpis?: string[];
  trends?: string[];
  kpis?: KpiData[];
}

interface ColumnAnalysisItem {
  name: string;
  dtype?: string;
  type_category?: string;
  missing_count?: number;
  missing?: number;
  unique_count?: number;
  unique?: number;
  mean?: number | string;
  min?: number | string;
  max?: number | string;
}

interface DataSummaryState {
  rows?: number;
  columns?: number | Record<string, string> | ColumnAnalysisItem[];
  source?: string;
  row_count?: number;
  column_count?: number;
  duplicate_rows?: number;
  missing_values_count?: number;
  missing_values_after_cleaning?: number;
  numeric_stats?: Record<string, { sum?: number; mean?: number; min?: number; max?: number }>;
  alerts?: { type: string; message: string }[];
}

interface PanelColumn {
  name: string;
  type: "numeric" | "text" | "date";
  unique?: number;
  missing: number;
  mean?: string;
  min?: string;
  max?: string;
}

/* ── Dashboard ───────────────────────────────────────────── */
export default function Dashboard() {
  const [aiInsights, setAiInsights] = useState<AiInsights | null>(null);
  const [areaChart, setAreaChart] = useState<ChartDataSet | null>(null);
  const [barChart, setBarChart] = useState<ChartDataSet | null>(null);
  const [pieChart, setPieChart] = useState<ChartDataSet & { colors: string[] } | null>(null);
  const [kpis, setKpis] = useState<KpiData[]>([]);
  const [dataSummary, setDataSummary] = useState<DataSummaryState | null>(null);
  const [fileId, setFileId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [lastUpdated, setLastUpdated] = useState<string>("");

  useEffect(() => {
    // Avoid hydration mismatch by setting client-side timestamp inside useEffect
    setLastUpdated(new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" }));

    // Load AI insights
    const savedInsights = localStorage.getItem("aiInsights");
    if (savedInsights) {
      try {
        const parsed = JSON.parse(savedInsights);
        const hasContent =
          parsed?.insights?.trim() ||
          (parsed?.recommended_kpis && parsed.recommended_kpis.length > 0);
        if (hasContent) setAiInsights(parsed);
        if (parsed?.kpis && parsed.kpis.length > 0) setKpis(parsed.kpis);
      } catch { /* ignore */ }
    }

    // Load chart data
    const savedChartData = localStorage.getItem("chartData");
    if (savedChartData) {
      try {
        const charts = JSON.parse(savedChartData);
        if (charts.area_chart?.data?.length > 0) setAreaChart(charts.area_chart);
        if (charts.bar_chart?.data?.length > 0) setBarChart(charts.bar_chart);
        if (charts.pie_chart?.data?.length > 0) setPieChart(charts.pie_chart);
      } catch { /* ignore */ }
    }

    // Load data summary
    const savedSummary = localStorage.getItem("dataSummary");
    if (savedSummary) {
      try { setDataSummary(JSON.parse(savedSummary)); } catch { /* ignore */ }
    }

    // Load file ID for download endpoint
    const savedFileId = localStorage.getItem("fileId");
    if (savedFileId) {
      try { setFileId(Number(savedFileId)); } catch { /* ignore */ }
    }
  }, []);

  // Resolve data
  const areaData = areaChart?.data ?? FALLBACK_AREA;
  const areaLabel = areaChart?.label ?? "الإيرادات · 7 أشهر";
  const areaTitle = areaChart?.title ?? "نمو الإيرادات";
  const barData = barChart?.data ?? FALLBACK_BAR;
  const barLabel = barChart?.label ?? "الزيارات · هذا الأسبوع";
  const barTitle = barChart?.title ?? "الزوار يومياً";
  const pieData = pieChart?.data ?? FALLBACK_PIE;
  const pieLabel = pieChart?.label ?? "الجلسات · نوع الجهاز";
  const pieTitle = pieChart?.title ?? "توزيع الأجهزة";
  const pieColors = pieChart?.colors ?? FALLBACK_COLORS;

  // Resolve KPIs
  const displayKpis: (KpiData & { sparkData: number[] })[] =
    kpis.length > 0
      ? kpis.slice(0, 4).map((k, i) => ({ ...k, sparkData: [SPARK_DATA_1, SPARK_DATA_2, SPARK_DATA_3, SPARK_DATA_4][i % 4] }))
      : [
          { title: "إجمالي الإيرادات", value: "$84,234", trend: "+12.5%", trendUp: true, sparkData: SPARK_DATA_1 },
          { title: "المستخدمون النشطون", value: "12,450", trend: "+8.2%", trendUp: true, sparkData: SPARK_DATA_2 },
          { title: "معدل التحويل", value: "4.83%", trend: "+2.4%", trendUp: true, sparkData: SPARK_DATA_3 },
          { title: "متوسط مدة الجلسة", value: "3:42", trend: "+15.1%", trendUp: true, sparkData: SPARK_DATA_4 },
        ];

  // Resolve counts robustly in case localStorage data shape differs
  const rowCount = typeof dataSummary?.row_count === "number"
    ? dataSummary.row_count
    : typeof dataSummary?.rows === "number"
    ? dataSummary.rows
    : 420;

  const columnCount = typeof dataSummary?.column_count === "number"
    ? dataSummary.column_count
    : typeof dataSummary?.columns === "number"
    ? dataSummary.columns
    : Array.isArray(dataSummary?.columns)
    ? dataSummary.columns.length
    : (dataSummary?.columns && typeof dataSummary.columns === "object")
    ? Object.keys(dataSummary.columns).length
    : 9;

  const panelColumns = useMemo<PanelColumn[] | undefined>(() => {
    if (!dataSummary?.columns) return undefined;
    if (Array.isArray(dataSummary.columns)) {
      return dataSummary.columns.map((c) => {
        const typeStr = String(c.dtype || c.type_category || "").toLowerCase();
        const type: "numeric" | "text" | "date" =
          typeStr.includes("int") || typeStr.includes("float") || typeStr.includes("number")
            ? "numeric"
            : typeStr.includes("datetime") || typeStr.includes("date")
            ? "date"
            : "text";
        return {
          name: c.name,
          type,
          unique: c.unique_count ?? c.unique,
          missing: c.missing_count ?? c.missing ?? 0,
          mean: c.mean !== undefined ? String(c.mean) : undefined,
          min: c.min !== undefined ? String(c.min) : undefined,
          max: c.max !== undefined ? String(c.max) : undefined,
        };
      });
    } else if (typeof dataSummary.columns === "object") {
      return Object.entries(dataSummary.columns).map(([name, dtype]) => {
        const typeStr = String(dtype).toLowerCase();
        const type: "numeric" | "text" | "date" =
          typeStr.includes("int") || typeStr.includes("float") || typeStr.includes("number")
            ? "numeric"
            : typeStr.includes("datetime") || typeStr.includes("date")
            ? "date"
            : "text";
        const stats = dataSummary.numeric_stats?.[name];
        return {
          name,
          type,
          unique: undefined,
          missing: 0,
          mean: stats?.mean !== undefined ? String(stats.mean) : undefined,
          min: stats?.min !== undefined ? String(stats.min) : undefined,
          max: stats?.max !== undefined ? String(stats.max) : undefined,
        };
      });
    }
    return undefined;
  }, [dataSummary]);

  // Missing values and quality score computation
  const missingCellsCount = useMemo(() => {
    if (!dataSummary) return 0;
    if (typeof dataSummary.missing_values_count === "number") return dataSummary.missing_values_count;
    if (typeof dataSummary.missing_values_after_cleaning === "number") return dataSummary.missing_values_after_cleaning;
    if (panelColumns) {
      return panelColumns.reduce((acc, col) => acc + (col.missing || 0), 0);
    }
    return 0;
  }, [dataSummary, panelColumns]);

  const duplicateRowsCount = useMemo(() => {
    if (!dataSummary) return 0;
    return typeof dataSummary.duplicate_rows === "number" ? dataSummary.duplicate_rows : 0;
  }, [dataSummary]);

  const qualityScore = useMemo(() => {
    if (!dataSummary) return 85;
    const rows = rowCount > 0 ? rowCount : 1;
    const cols = columnCount > 0 ? columnCount : 1;
    const totalCells = rows * cols;
    const missingRatio = missingCellsCount / totalCells;
    const duplicateRatio = duplicateRowsCount / rows;
    const cleanScore = 100 - (missingRatio * 50) - (duplicateRatio * 30);
    return Math.round(Math.min(99, Math.max(45, cleanScore)));
  }, [dataSummary, rowCount, columnCount, missingCellsCount, duplicateRowsCount]);

  // Compute 6 radar dimensions from real data
  const computedRadarData = useMemo(() => {
    if (!dataSummary && !panelColumns) {
      return undefined;
    }
    const rows = rowCount > 0 ? rowCount : 1;
    const cols = columnCount > 0 ? columnCount : 1;
    const totalCells = rows * cols;

    // 1. Completeness (الاكتمال): non-missing percentage
    const missingRatio = totalCells > 0 ? missingCellsCount / totalCells : 0;
    const completeness = Math.round(Math.min(100, Math.max(30, (1 - missingRatio) * 100)));

    // 2. Accuracy (الدقة): non-duplicates
    const duplicateRatio = rows > 0 ? duplicateRowsCount / rows : 0;
    const accuracy = Math.round(Math.min(100, Math.max(35, (1 - duplicateRatio) * 100)));

    // 3. Consistency (الاتساق): type validation and alerts count
    const alertsCount = dataSummary?.alerts?.length || 0;
    const consistency = Math.round(Math.min(100, Math.max(40, 95 - alertsCount * 5)));

    // 4. Recency (التحديث): check if date columns exist and are parsed
    const hasDateCol = panelColumns ? panelColumns.some(c => c.type === "date") : false;
    const recency = hasDateCol ? 96 : 82;

    // 5. Comprehensiveness (الشمولية): check column count and diversity
    const typesSet = new Set(panelColumns?.map(c => c.type) || []);
    const diversityBonus = typesSet.size * 10;
    const comprehensiveness = Math.round(Math.min(100, Math.max(45, (Math.min(columnCount, 15) / 15) * 60 + diversityBonus)));

    // 6. Reliability (الموثوقية): average quality
    const reliability = Math.round((completeness + accuracy + consistency + recency + comprehensiveness) / 5);

    return [
      { subject: "الاكتمال", value: completeness, fullMark: 100 },
      { subject: "الدقة", value: accuracy, fullMark: 100 },
      { subject: "الاتساق", value: consistency, fullMark: 100 },
      { subject: "التحديث", value: recency, fullMark: 100 },
      { subject: "الشمولية", value: comprehensiveness, fullMark: 100 },
      { subject: "الموثوقية", value: reliability, fullMark: 100 },
    ];
  }, [dataSummary, panelColumns, rowCount, columnCount, missingCellsCount, duplicateRowsCount]);

  // Search filtering
  const filteredKpis = useMemo(() => {
    if (!searchQuery.trim()) return displayKpis;
    const q = searchQuery.trim().toLowerCase();
    const filtered = displayKpis.filter(k => k.title.toLowerCase().includes(q) || k.value.toLowerCase().includes(q));
    return filtered.length > 0 ? filtered : displayKpis;
  }, [displayKpis, searchQuery]);

  const filteredPanelColumns = useMemo(() => {
    if (!panelColumns) return undefined;
    if (!searchQuery.trim()) return panelColumns;
    const q = searchQuery.trim().toLowerCase();
    return panelColumns.filter(c => c.name.toLowerCase().includes(q) || c.type.toLowerCase().includes(q));
  }, [panelColumns, searchQuery]);

  // ── Build analyst report ─────────────────────────────────
  const analystReport = useMemo(() => generateAnalystReport({
    dataSummary: dataSummary as unknown as Record<string, unknown> | null,
    aiInsights: aiInsights as Parameters<typeof generateAnalystReport>[0]["aiInsights"],
    kpis: displayKpis.map(k => ({ title: k.title, value: k.value, trend: k.trend, trendUp: k.trendUp ?? true })),
  }), [dataSummary, aiInsights, displayKpis]);

  return (
    <div
      className="dashboard-layout"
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
        <TopBar onSearch={(q) => setSearchQuery(q)} />

        {/* Status Strip */}
        <StatusStrip
          qualityScore={qualityScore}
          rows={rowCount}
          columns={columnCount}
          lastUpdated={lastUpdated || "—"}
          isComplete={true}
        />

        <main
          className="dashboard-main"
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "var(--space-8) var(--space-8) var(--space-16)",
          }}
        >
          <div
            style={{
              maxWidth: "1280px",
              margin: "0 auto",
              display: "flex",
              flexDirection: "column",
              gap: "var(--space-12)",
            }}
          >
            {/* ── Page header ── */}
            <div
              className="page-header"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-end",
                borderBottom: "1px solid var(--color-border)",
                paddingBottom: "var(--space-4)",
              }}
            >
              <div>
                <h1
                  style={{
                    fontFamily: "var(--font-serif)",
                    fontSize: "var(--text-2xl)",
                    fontWeight: 700,
                    letterSpacing: "0",
                    lineHeight: 1.2,
                    marginBottom: "var(--space-2)",
                  }}
                >
                  نظرة شاملة 360°
                </h1>
                <p style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)" }}>
                  لوحة قيادة متكاملة تمنحك رؤية كاملة لبياناتك من كل الزوايا.
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-4)" }}>
                <span
                  style={{
                    fontSize: "var(--text-xs)",
                    color: "var(--color-fg-muted)",
                    fontWeight: 600,
                  }}
                >
                  {areaChart ? "من البيانات المرفوعة" : "بيانات عشوائية"}
                </span>
                <ExportMenu
                  fileId={fileId}
                  chartIds={[
                    { id: "chart-area", name: "المخطط المساحي" },
                    { id: "chart-pie", name: "المخطط الدائري" },
                    { id: "chart-bar", name: "مخطط الأعمدة" },
                  ]}
                  onExportChartPng={(chartId, chartName) => exportChartAsPng(chartId, chartName)}
                />
                <ExportPdfButton report={analystReport} />
              </div>
            </div>

            {/* ── Alerts ── */}
            {dataSummary?.alerts && dataSummary.alerts.length > 0 && (
              <div style={{
                display: "flex",
                flexDirection: "column",
                gap: "var(--space-2)",
                padding: "var(--space-4)",
                backgroundColor: "rgba(245, 158, 11, 0.1)",
                border: "1px solid var(--color-warning)",
                borderRadius: "4px"
              }}>
                {dataSummary.alerts.map((alert, idx) => (
                  <div key={idx} style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", color: "var(--color-warning)" }}>
                    <AlertTriangle size={16} />
                    <span style={{ fontSize: "var(--text-sm)", fontWeight: 500 }}>{alert.message}</span>
                  </div>
                ))}
              </div>
            )}

            {/* ── AI Insights ── */}
            {aiInsights && (
              <InsightPanel
                insights={aiInsights.insights ?? ""}
                kpis={aiInsights.recommended_kpis}
                trends={aiInsights.trends}
              />
            )}

            {/* ── KPI Cards ── */}
            <div
              className="grid grid-cols-2 md:grid-cols-4 gap-0 border-t border-[var(--color-border)]"
            >
              {filteredKpis.map((kpi, idx) => (
                <div
                  key={idx}
                  style={{
                    borderLeft: idx > 0 ? "1px solid var(--color-border)" : "none",
                  }}
                >
                  <KpiCard
                    title={kpi.title}
                    value={kpi.value}
                    trend={kpi.trend}
                    trendUp={kpi.trendUp}
                    sparkData={kpi.sparkData}
                  />
                </div>
              ))}
            </div>

            {/* ── Charts Row 1: Area + Radar ── */}
            <div
              className="grid grid-cols-1 lg:grid-cols-2 gap-8"
            >
              {/* Area chart */}
              <ChartCard label={areaLabel} title={areaTitle}>
                <div id="chart-area" className="chart-area-height" style={{ height: "280px", width: "100%", direction: "ltr" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={areaData} margin={{ top: 4, right: 0, bottom: 0, left: -16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} strokeOpacity={0.6} />
                      <XAxis dataKey="name" tick={{ fill: "#6b7280", fontSize: 11 }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} tickLine={false} axisLine={false} />
                      <Tooltip cursor={{ fill: "#f3f4f6", opacity: 0.4 }} contentStyle={tooltipStyle} itemStyle={{ color: "#111827", fontWeight: 600 }} />
                      <Area isAnimationActive={false} type="monotone" dataKey="value" stroke="#4f46e5" strokeWidth={2} fillOpacity={0.15} fill="#4f46e5" dot={false} activeDot={{ r: 4, fill: "#4f46e5", strokeWidth: 0 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>

              {/* Radar Chart */}
              <RadarSection data={computedRadarData} />
            </div>

            {/* ── Charts Row 2: Donut + Data Summary ── */}
            <div
              className="grid grid-cols-1 lg:grid-cols-2 gap-8"
            >
              {/* Donut chart */}
              <ChartCard label={pieLabel} title={pieTitle}>
                <div id="chart-pie" style={{ height: "200px", width: "100%", direction: "ltr" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie isAnimationActive={false} data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={78} paddingAngle={2} dataKey="value" stroke="none">
                        {pieData.map((_, idx) => (
                          <Cell key={idx} fill={pieColors[idx % pieColors.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                {/* Legend */}
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)", marginTop: "var(--space-4)" }}>
                  {pieData.map((d, idx) => (
                    <div key={d.name} style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                        <div style={{ width: "8px", height: "8px", background: pieColors[idx % pieColors.length], flexShrink: 0 }} />
                        <span style={{ fontSize: "var(--text-xs)", color: "var(--color-fg-muted)" }}>{d.name}</span>
                      </div>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-xs)", color: "var(--color-fg)", fontWeight: 600 }}>
                        {d.pct ?? `${d.value}`}
                      </span>
                    </div>
                  ))}
                </div>
              </ChartCard>

              {/* Data Summary */}
              <DataSummaryPanel
                columns={filteredPanelColumns}
                totalRows={rowCount}
                totalColumns={columnCount}
              />
            </div>

            {/* ── Bar Chart ── */}
            <ChartCard label={barLabel} title={barTitle}>
              <div id="chart-bar" style={{ height: "220px", width: "100%", direction: "ltr" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} barSize={28} margin={{ top: 4, right: 0, bottom: 0, left: -16 }}>
                    <XAxis dataKey="name" tick={{ fill: "#6b7280", fontSize: 11 }} tickLine={false} axisLine={{ stroke: "#e5e7eb" }} />
                    <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: "#f3f4f6", opacity: 0.4 }} contentStyle={tooltipStyle} />
                    <Bar isAnimationActive={false} dataKey="value" fill="#4f46e5" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            {/* ── Activity Timeline ── */}
            <ActivityTimeline />

          </div>
        </main>
      </div>
    </div>
  );
}
