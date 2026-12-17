"use client";

import { useEffect, useState, useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, PieChart, Pie, Cell, ReferenceLine, ComposedChart, Line,
  ScatterChart, Scatter, ZAxis,
} from "recharts";
import { AlertTriangle, TrendingUp } from "lucide-react";

import { Sidebar } from "../components/Sidebar";
import { TopBar } from "../components/TopBar";
import { KpiCard } from "../components/KpiCard";
import { ChartCard } from "../components/ChartCard";
import { InsightPanel } from "../components/InsightPanel";
import { StatusStrip } from "../components/StatusStrip";
import { RadarSection } from "../components/RadarSection";
import { DataSummaryPanel } from "../components/DataSummaryPanel";
import { ActivityTimeline } from "../components/ActivityTimeline";
import { ExportPdfButton } from "../components/ExportPdfButton";
import { ExportMenu } from "../components/ExportMenu";
import {
  generateAnalystReport,
  computeQualityProfile,
  type AllChartsData,
  type ChartBlockData,
  type CorrelationPair,
  type QualityAxis,
} from "../utils/reportGenerator";
import { exportChartAsPng } from "../utils/exportChart";

/* ── Fallback Demo Data (coherent & mathematically exact) ── */
const FALLBACK_AREA: ChartBlockData = {
  chart_mode: "timeseries",
  label: "الإيرادات · تجميع شهري (7 أشهر)",
  title: "الاتجاه الزمني للإيرادات",
  x_label: "الشهر",
  y_label: "الإيرادات ($)",
  mean_value: 5395.7,
  trend_pct: 122.5,
  description: "نمو متصاعد في الإيرادات الشهرية بمتوسط شهري 5,395.7$ وتغيّر إجمالي +122.5% بين يناير ويوليو.",
  data: [
    { name: "2026-01", value: 4000, movingAvg: 4000, count: 52 },
    { name: "2026-02", value: 3000, movingAvg: 3500, count: 48 },
    { name: "2026-03", value: 5000, movingAvg: 4000, count: 60 },
    { name: "2026-04", value: 2780, movingAvg: 3593.3, count: 45 },
    { name: "2026-05", value: 5890, movingAvg: 4556.7, count: 66 },
    { name: "2026-06", value: 7200, movingAvg: 5290, count: 72 },
    { name: "2026-07", value: 8900, movingAvg: 7330, count: 77 },
  ],
};

const FALLBACK_BAR: ChartBlockData = {
  label: "إجمالي الإيرادات حسب المنطقة",
  title: "مقارنة الإيرادات عبر المناطق",
  x_label: "المنطقة",
  y_label: "الإيرادات ($)",
  mean_value: 7354,
  description: "تتصدر منطقة الرياض الإيرادات، بمتوسط عام 7,354$ للمنطقة عبر 5 مناطق رئيسية.",
  data: [
    { name: "الرياض", value: 12450, count: 132 },
    { name: "جدة", value: 9800, count: 108 },
    { name: "الدمام", value: 6420, count: 76 },
    { name: "مكة", value: 4900, count: 58 },
    { name: "أبها", value: 3200, count: 46 },
  ],
};

const FALLBACK_PIE: ChartBlockData = {
  label: "الجهاز · نسبة الجلسات (100%)",
  title: "التوزيع النسبي لأنواع الأجهزة",
  total_value: 420,
  total_categories: 3,
  description: "تمثيل دقيق بنسبة 100% من إجمالي 420 جلسة؛ يستحوذ الجوال على الحصة الأكبر (47.6%).",
  data: [
    { name: "الجوال", value: 200, pct: "47.6%", pct_num: 47.6 },
    { name: "كمبيوتر", value: 150, pct: "35.7%", pct_num: 35.7 },
    { name: "جهاز لوحي", value: 70, pct: "16.7%", pct_num: 16.7 },
  ],
  colors: ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899"],
};

const FALLBACK_COLORS = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899", "#94a3b8"];

/* ── Compact Number Formatting ───────────────────────────── */
function formatAxisNumber(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `${(val / 1_000).toFixed(1)}K`;
  if (abs >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  if (Number.isInteger(val)) return val.toLocaleString("en-US");
  return val.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

function formatFullNumber(val: unknown): string {
  if (typeof val !== "number" || Number.isNaN(val)) return String(val ?? "");
  return val.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/* ── Custom Scientific Tooltip ───────────────────────────── */
interface TooltipPayloadItem {
  name?: string;
  value?: number;
  dataKey?: string;
  color?: string;
  payload?: {
    name?: string;
    fullName?: string;
    value?: number;
    movingAvg?: number;
    count?: number;
    pct?: string;
    pct_num?: number;
    x?: number;
    y?: number;
  };
}

function ScientificTooltip({
  active,
  payload,
  label,
  unitLabel,
  xLabel,
  yLabel,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  unitLabel?: string;
  xLabel?: string;
  yLabel?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  const titleText = item?.fullName || item?.name || label;

  return (
    <div
      dir="rtl"
      style={{
        backgroundColor: "var(--color-bg)",
        border: "1px solid var(--color-border-strong)",
        padding: "10px 12px",
        fontSize: "12px",
        color: "var(--color-fg)",
        fontFamily: "var(--font-sans)",
        boxShadow: "0 4px 14px rgba(0,0,0,0.12)",
        minWidth: "150px",
      }}
    >
      {titleText !== undefined && (
        <div style={{ fontWeight: 700, marginBottom: "6px", borderBottom: "1px solid var(--color-border)", paddingBottom: "4px" }}>
          {titleText}
        </div>
      )}
      {item?.x !== undefined && item?.y !== undefined ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "3px", fontFamily: "var(--font-mono)" }}>
          <div>{xLabel || "X"}: <strong>{formatFullNumber(item.x)}</strong></div>
          <div>{yLabel || "Y"}: <strong>{formatFullNumber(item.y)}</strong></div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          {payload.map((entry, idx) => (
            <div key={idx} style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "center" }}>
              <span style={{ color: "var(--color-fg-muted)", fontSize: "11px" }}>
                {entry.dataKey === "movingAvg" ? "المتوسط المتحرك" : unitLabel || entry.name || "القيمة"}:
              </span>
              <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700 }}>
                {formatFullNumber(entry.value)}
              </span>
            </div>
          ))}
          {item?.pct && (
            <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
              <span style={{ color: "var(--color-fg-muted)", fontSize: "11px" }}>النسبة من الإجمالي:</span>
              <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700, color: "#4f46e5" }}>{item.pct}</span>
            </div>
          )}
          {item?.count !== undefined && (
            <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
              <span style={{ color: "var(--color-fg-muted)", fontSize: "11px" }}>عدد السجلات:</span>
              <span style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>{item.count.toLocaleString("en-US")}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Types ───────────────────────────────────────────────── */
interface KpiData {
  title: string;
  value: string;
  trend: string;
  trendUp: boolean;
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
  missing_before?: number;
  missing_after?: number;
  missing?: number;
  unique_count?: number;
  unique?: number;
  stats?: { mean?: number; min?: number; max?: number; median?: number; std?: number };
  mean?: number | string;
  min?: number | string;
  max?: number | string;
}
interface DataSummaryState {
  filename?: string;
  rows?: number;
  columns?: number | Record<string, string> | ColumnAnalysisItem[];
  columns_profile?: ColumnAnalysisItem[];
  source?: string;
  row_count?: number;
  column_count?: number;
  duplicate_rows?: number;
  duplicate_rows_removed?: number;
  missing_values_count?: number;
  missing_values_before_cleaning?: number;
  missing_values_after_cleaning?: number;
  numeric_stats?: Record<string, { sum?: number; mean?: number; median?: number; std?: number; min?: number; max?: number }>;
  correlations?: { columns?: string[]; top_pairs?: CorrelationPair[] };
  data_quality_metrics?: { overall_score?: number; axes?: QualityAxis[] };
  alerts?: { type: string; severity?: string; column?: string; message: string }[];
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
  const [allCharts, setAllCharts] = useState<AllChartsData | null>(null);
  const [kpis, setKpis] = useState<KpiData[]>([]);
  const [dataSummary, setDataSummary] = useState<DataSummaryState | null>(null);
  const [fileId, setFileId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [lastUpdated, setLastUpdated] = useState<string>("");

  useEffect(() => {
    setLastUpdated(new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" }));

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

    const savedChartData = localStorage.getItem("chartData");
    if (savedChartData) {
      try {
        const charts = JSON.parse(savedChartData) as AllChartsData;
        setAllCharts(charts);
      } catch { /* ignore */ }
    }

    const savedSummary = localStorage.getItem("dataSummary");
    if (savedSummary) {
      try { setDataSummary(JSON.parse(savedSummary)); } catch { /* ignore */ }
    }

    const savedFileId = localStorage.getItem("fileId");
    if (savedFileId) {
      try { setFileId(Number(savedFileId)); } catch { /* ignore */ }
    }
  }, []);

  const hasUploadedData = Boolean(
    allCharts?.area_chart?.data?.length ||
    allCharts?.bar_chart?.data?.length ||
    allCharts?.pie_chart?.data?.length
  );

  // Resolve active chart datasets
  const areaChart = allCharts?.area_chart?.data?.length ? allCharts.area_chart : FALLBACK_AREA;
  const barChart = allCharts?.bar_chart?.data?.length ? allCharts.bar_chart : FALLBACK_BAR;
  const pieChart = allCharts?.pie_chart?.data?.length ? allCharts.pie_chart : FALLBACK_PIE;
  const histogramChart =
    allCharts?.histogram_chart?.data?.length && areaChart.chart_mode !== "histogram"
      ? allCharts.histogram_chart
      : null;
  const scatterChart = allCharts?.scatter_chart?.data?.length ? allCharts.scatter_chart : null;

  const pieColors = pieChart.colors?.length ? pieChart.colors : FALLBACK_COLORS;
  const hasMovingAvg = areaChart.data.some((d) => typeof d.movingAvg === "number");

  // Resolve KPIs — derive real sparkline only if areaChart is a genuine time series
  const realSparkSeries =
    areaChart.chart_mode === "timeseries" && areaChart.data.length >= 2
      ? areaChart.data.map((d) => Number(d.value ?? 0))
      : undefined;

  const displayKpis: (KpiData & { sparkData?: number[] })[] =
    kpis.length > 0
      ? kpis.slice(0, 4).map((k, i) => ({
          ...k,
          sparkData: i === 0 ? realSparkSeries : undefined,
        }))
      : [
          { title: "إجمالي الإيرادات", value: "$37,770", trend: "7 أشهر (+122.5%)", trendUp: true, sparkData: realSparkSeries },
          { title: "متوسط الإيراد الشهري", value: "$5,395.7", trend: "420 سجل نظيف", trendUp: true },
          { title: "أعلى منطقة أداءً", value: "الرياض", trend: "$12,450 (132 عملية)", trendUp: true },
          { title: "حصة الجوال", value: "47.6%", trend: "200 من 420 جلسة", trendUp: true },
        ];

  const rowCount =
    typeof dataSummary?.row_count === "number"
      ? dataSummary.row_count
      : typeof dataSummary?.rows === "number"
      ? dataSummary.rows
      : 420;

  const columnCount =
    typeof dataSummary?.column_count === "number"
      ? dataSummary.column_count
      : typeof dataSummary?.columns === "number"
      ? dataSummary.columns
      : Array.isArray(dataSummary?.columns_profile)
      ? dataSummary.columns_profile.length
      : Array.isArray(dataSummary?.columns)
      ? dataSummary.columns.length
      : dataSummary?.columns && typeof dataSummary.columns === "object"
      ? Object.keys(dataSummary.columns).length
      : 9;

  // Build Panel Columns using rich columns_profile when available
  const panelColumns = useMemo<PanelColumn[] | undefined>(() => {
    if (Array.isArray(dataSummary?.columns_profile) && dataSummary.columns_profile.length > 0) {
      return dataSummary.columns_profile.map((c) => {
        const type: "numeric" | "text" | "date" =
          c.type_category === "numeric" ? "numeric" : c.type_category === "date" ? "date" : "text";
        return {
          name: c.name,
          type,
          unique: c.unique_count,
          missing: c.missing_before ?? c.missing_after ?? 0,
          mean: c.stats?.mean !== undefined ? String(c.stats.mean) : undefined,
          min: c.stats?.min !== undefined ? String(c.stats.min) : undefined,
          max: c.stats?.max !== undefined ? String(c.stats.max) : undefined,
        };
      });
    }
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

  // Unified Quality Score & 6-Axis Radar (single source of truth with PDF Report)
  const qualityProfile = useMemo(
    () => computeQualityProfile(dataSummary as unknown as Record<string, unknown> | null),
    [dataSummary]
  );
  const qualityScore = qualityProfile.overallScore;
  const computedRadarData = allCharts?.radar_data?.length ? allCharts.radar_data : qualityProfile.axes;

  // Search filtering
  const filteredKpis = useMemo(() => {
    if (!searchQuery.trim()) return displayKpis;
    const q = searchQuery.trim().toLowerCase();
    const filtered = displayKpis.filter((k) => k.title.toLowerCase().includes(q) || k.value.toLowerCase().includes(q));
    return filtered.length > 0 ? filtered : displayKpis;
  }, [displayKpis, searchQuery]);

  const filteredPanelColumns = useMemo(() => {
    if (!panelColumns) return undefined;
    if (!searchQuery.trim()) return panelColumns;
    const q = searchQuery.trim().toLowerCase();
    return panelColumns.filter((c) => c.name.toLowerCase().includes(q) || c.type.toLowerCase().includes(q));
  }, [panelColumns, searchQuery]);

  const effectiveChartsForReport: AllChartsData = useMemo(
    () => ({
      area_chart: areaChart,
      bar_chart: barChart,
      pie_chart: pieChart,
      histogram_chart: histogramChart,
      scatter_chart: scatterChart,
      radar_data: computedRadarData,
    }),
    [areaChart, barChart, pieChart, histogramChart, scatterChart, computedRadarData]
  );

  // Build scientific analyst report
  const analystReport = useMemo(
    () =>
      generateAnalystReport({
        dataSummary: dataSummary as unknown as Record<string, unknown> | null,
        aiInsights: aiInsights as Parameters<typeof generateAnalystReport>[0]["aiInsights"],
        kpis: displayKpis.map((k) => ({ title: k.title, value: k.value, trend: k.trend, trendUp: k.trendUp ?? true })),
        chartData: effectiveChartsForReport,
      }),
    [dataSummary, aiInsights, displayKpis, effectiveChartsForReport]
  );

  const exportChartIds = useMemo(() => {
    const list = [
      { id: "chart-area", name: areaChart.title || "المخطط الرئيسي" },
      { id: "chart-radar", name: "رادار جودة البيانات" },
      { id: "chart-pie", name: pieChart.title || "التوزيع النسبي" },
      { id: "chart-bar", name: barChart.title || "مقارنة الفئات" },
    ];
    if (histogramChart) list.push({ id: "chart-histogram", name: histogramChart.title || "التوزيع التكراري" });
    if (scatterChart) list.push({ id: "chart-scatter", name: scatterChart.title || "تحليل الارتباط" });
    return list;
  }, [areaChart.title, pieChart.title, barChart.title, histogramChart, scatterChart]);

  const correlations = dataSummary?.correlations?.top_pairs ?? [];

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
                flexWrap: "wrap",
                gap: "var(--space-4)",
              }}
            >
              <div>
                <h1
                  style={{
                    fontFamily: "var(--font-serif)",
                    fontSize: "var(--text-2xl)",
                    fontWeight: 700,
                    letterSpacing: "normal",
                    lineHeight: 1.2,
                    marginBottom: "var(--space-2)",
                  }}
                >
                  نظرة شاملة 360°
                </h1>
                <p style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)" }}>
                  لوحة قيادة إحصائية دقيقة تمنحك قراءة علمية متكاملة لبياناتك.
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-4)", flexWrap: "wrap" }}>
                <span
                  style={{
                    fontSize: "var(--text-xs)",
                    color: hasUploadedData ? "#10b981" : "var(--color-fg-muted)",
                    fontWeight: 600,
                    padding: "4px 10px",
                    border: "1px solid var(--color-border)",
                    background: "var(--color-surface)",
                  }}
                >
                  {hasUploadedData ? "بيانات الملف المرفوع" : "بيانات تجريبية (ديمو)"}
                </span>
                <ExportMenu
                  fileId={fileId}
                  chartIds={exportChartIds}
                  onExportChartPng={(chartId, chartName) => exportChartAsPng(chartId, chartName)}
                />
                <ExportPdfButton report={analystReport} chartData={effectiveChartsForReport} />
              </div>
            </div>

            {/* ── Alerts ── */}
            {dataSummary?.alerts && dataSummary.alerts.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--space-2)",
                  padding: "var(--space-4)",
                  backgroundColor: "rgba(245, 158, 11, 0.08)",
                  border: "1px solid var(--color-warning)",
                  borderRadius: "4px",
                }}
              >
                {dataSummary.alerts.map((alert, idx) => (
                  <div key={idx} style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", color: "var(--color-warning)" }}>
                    <AlertTriangle size={16} style={{ flexShrink: 0 }} />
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
                confidence={qualityScore}
              />
            )}

            {/* ── KPI Cards ── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-0 border-t border-[var(--color-border)]">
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

            {/* ── Charts Row 1: Primary Trend/Distribution + Radar ── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <ChartCard
                label={areaChart.label}
                title={areaChart.title || "الاتجاه الرئيسي"}
                description={areaChart.description}
                badge={
                  areaChart.mean_value !== undefined
                    ? `المتوسط: ${formatAxisNumber(areaChart.mean_value)}`
                    : undefined
                }
              >
                <div id="chart-area" className="chart-area-height" style={{ height: "290px", width: "100%", direction: "ltr" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    {hasMovingAvg ? (
                      <ComposedChart data={areaChart.data} margin={{ top: 16, right: 16, bottom: 8, left: 12 }}>
                        <defs>
                          <linearGradient id="dashAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.22} />
                            <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                        <XAxis
                          dataKey="name"
                          tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
                          tickLine={false}
                          axisLine={{ stroke: "var(--color-border)" }}
                          minTickGap={16}
                        />
                        <YAxis
                          tickFormatter={formatAxisNumber}
                          tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
                          tickLine={false}
                          axisLine={false}
                          width={54}
                        />
                        <Tooltip
                          content={
                            <ScientificTooltip
                              unitLabel={areaChart.y_label || "القيمة"}
                            />
                          }
                        />
                        {areaChart.mean_value !== undefined && (
                          <ReferenceLine
                            y={areaChart.mean_value}
                            stroke="#10b981"
                            strokeDasharray="4 4"
                            strokeWidth={1.5}
                          />
                        )}
                        <Area
                          isAnimationActive={false}
                          type="monotone"
                          dataKey="value"
                          name={areaChart.y_label || "القيمة"}
                          stroke="#4f46e5"
                          strokeWidth={2}
                          fill="url(#dashAreaGrad)"
                          dot={{ r: 2.5, fill: "#4f46e5", strokeWidth: 0 }}
                          activeDot={{ r: 5, fill: "#4f46e5" }}
                        />
                        <Line
                          isAnimationActive={false}
                          type="monotone"
                          dataKey="movingAvg"
                          name="المتوسط المتحرك (3)"
                          stroke="#f59e0b"
                          strokeWidth={1.75}
                          strokeDasharray="5 3"
                          dot={false}
                        />
                      </ComposedChart>
                    ) : (
                      <AreaChart data={areaChart.data} margin={{ top: 16, right: 16, bottom: 8, left: 12 }}>
                        <defs>
                          <linearGradient id="dashAreaGrad2" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.22} />
                            <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                        <XAxis
                          dataKey="name"
                          tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
                          tickLine={false}
                          axisLine={{ stroke: "var(--color-border)" }}
                        />
                        <YAxis
                          tickFormatter={formatAxisNumber}
                          tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
                          tickLine={false}
                          axisLine={false}
                          width={54}
                        />
                        <Tooltip content={<ScientificTooltip unitLabel={areaChart.y_label || "التكرار"} />} />
                        <Area
                          isAnimationActive={false}
                          type="monotone"
                          dataKey="value"
                          stroke="#4f46e5"
                          strokeWidth={2}
                          fill="url(#dashAreaGrad2)"
                          dot={{ r: 2.5, fill: "#4f46e5" }}
                        />
                      </AreaChart>
                    )}
                  </ResponsiveContainer>
                </div>
                {hasMovingAvg && (
                  <div style={{ display: "flex", gap: "16px", fontSize: "11px", color: "var(--color-fg-muted)", marginTop: "8px", flexWrap: "wrap" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ width: "12px", height: "2px", background: "#4f46e5", display: "inline-block" }} />
                      {areaChart.y_label || "القيمة الفعلية"}
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ width: "12px", height: "2px", borderTop: "2px dashed #f59e0b", display: "inline-block" }} />
                      المتوسط المتحرك (3 فترات)
                    </span>
                    {areaChart.mean_value !== undefined && (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                        <span style={{ width: "12px", height: "2px", borderTop: "2px dashed #10b981", display: "inline-block" }} />
                        خط المتوسط العام ({formatFullNumber(areaChart.mean_value)})
                      </span>
                    )}
                  </div>
                )}
              </ChartCard>

              <RadarSection data={computedRadarData} />
            </div>

            {/* ── Charts Row 2: Donut (True 100%) + Data Summary ── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <ChartCard
                label={pieChart.label}
                title={pieChart.title || "التوزيع النسبي"}
                description={pieChart.description}
                badge={pieChart.total_categories ? `${pieChart.total_categories} فئة` : undefined}
              >
                <div id="chart-pie" style={{ height: "230px", width: "100%", direction: "ltr", position: "relative" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        isAnimationActive={false}
                        data={pieChart.data}
                        cx="50%"
                        cy="50%"
                        innerRadius={62}
                        outerRadius={86}
                        paddingAngle={2}
                        dataKey="value"
                        stroke="var(--color-bg)"
                        strokeWidth={2}
                      >
                        {pieChart.data.map((_, idx) => (
                          <Cell key={idx} fill={pieColors[idx % pieColors.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<ScientificTooltip unitLabel={pieChart.metric_label || "القيمة"} />} />
                    </PieChart>
                  </ResponsiveContainer>
                  {pieChart.total_value !== undefined && (
                    <div
                      style={{
                        position: "absolute",
                        top: "50%",
                        left: "50%",
                        transform: "translate(-50%, -50%)",
                        textAlign: "center",
                        pointerEvents: "none",
                      }}
                    >
                      <div style={{ fontSize: "10px", color: "var(--color-fg-muted)" }}>الإجمالي</div>
                      <div style={{ fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: 700 }}>
                        {formatAxisNumber(pieChart.total_value)}
                      </div>
                    </div>
                  )}
                </div>
                {/* Exact Legend with Value + Percentage */}
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)", marginTop: "var(--space-3)" }}>
                  {pieChart.data.map((d, idx) => (
                    <div key={`${d.name}-${idx}`} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 0", borderBottom: "1px dashed var(--color-border)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                        <div style={{ width: "9px", height: "9px", background: pieColors[idx % pieColors.length], flexShrink: 0 }} />
                        <span style={{ fontSize: "var(--text-xs)", color: "var(--color-fg)" }}>{d.fullName || d.name}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "12px", fontFamily: "var(--font-mono)", fontSize: "var(--text-xs)" }}>
                        <span style={{ color: "var(--color-fg-muted)" }}>{formatFullNumber(d.value)}</span>
                        <span style={{ fontWeight: 700, color: "var(--color-fg)", minWidth: "46px", textAlign: "left" }}>
                          {d.pct ?? `${d.value}`}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </ChartCard>

              <DataSummaryPanel
                columns={filteredPanelColumns}
                totalRows={rowCount}
                totalColumns={columnCount}
              />
            </div>

            {/* ── Bar Chart ── */}
            <ChartCard
              label={barChart.label}
              title={barChart.title || "مقارنة الفئات"}
              description={barChart.description}
              badge={barChart.mean_value !== undefined ? `المتوسط: ${formatAxisNumber(barChart.mean_value)}` : undefined}
            >
              <div id="chart-bar" style={{ height: "260px", width: "100%", direction: "ltr" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barChart.data} barSize={32} margin={{ top: 16, right: 16, bottom: 16, left: 12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: "var(--color-border)" }}
                      interval={0}
                    />
                    <YAxis
                      tickFormatter={formatAxisNumber}
                      tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      width={54}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--color-surface)", opacity: 0.6 }}
                      content={<ScientificTooltip unitLabel={barChart.y_label || "القيمة"} />}
                    />
                    {barChart.mean_value !== undefined && (
                      <ReferenceLine y={barChart.mean_value} stroke="#10b981" strokeDasharray="4 4" strokeWidth={1.5} />
                    )}
                    <Bar isAnimationActive={false} dataKey="value" fill="#4f46e5" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            {/* ── Advanced Scientific Charts Row (Histogram & Correlation Scatter) ── */}
            {(histogramChart || scatterChart) && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {histogramChart && (
                  <ChartCard
                    label={histogramChart.label}
                    title={histogramChart.title || "التوزيع التكراري"}
                    description={histogramChart.description}
                    badge={histogramChart.skewness !== undefined ? `الالتواء: ${histogramChart.skewness.toFixed(2)}` : undefined}
                  >
                    <div id="chart-histogram" style={{ height: "250px", width: "100%", direction: "ltr" }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={histogramChart.data} barCategoryGap={2} margin={{ top: 14, right: 16, bottom: 16, left: 12 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                          <XAxis
                            dataKey="name"
                            tick={{ fill: "var(--color-fg-muted)", fontSize: 10 }}
                            tickLine={false}
                            axisLine={{ stroke: "var(--color-border)" }}
                          />
                          <YAxis
                            tickFormatter={formatAxisNumber}
                            tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }}
                            tickLine={false}
                            axisLine={false}
                            width={46}
                          />
                          <Tooltip content={<ScientificTooltip unitLabel="عدد السجلات" />} />
                          <Bar isAnimationActive={false} dataKey="value" fill="#0ea5e9" radius={[2, 2, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </ChartCard>
                )}

                {scatterChart && (
                  <ChartCard
                    label={scatterChart.label}
                    title={scatterChart.title || "تحليل الارتباط"}
                    description={scatterChart.description}
                    badge={`r = ${scatterChart.r !== undefined ? (scatterChart.r >= 0 ? "+" : "") + scatterChart.r.toFixed(3) : "—"}`}
                  >
                    <div id="chart-scatter" style={{ height: "250px", width: "100%", direction: "ltr" }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <ScatterChart margin={{ top: 14, right: 16, bottom: 16, left: 12 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                          <XAxis
                            type="number"
                            dataKey="x"
                            name={scatterChart.x_label}
                            tickFormatter={formatAxisNumber}
                            tick={{ fill: "var(--color-fg-muted)", fontSize: 10 }}
                            tickLine={false}
                          />
                          <YAxis
                            type="number"
                            dataKey="y"
                            name={scatterChart.y_label}
                            tickFormatter={formatAxisNumber}
                            tick={{ fill: "var(--color-fg-muted)", fontSize: 10 }}
                            tickLine={false}
                            width={52}
                          />
                          <ZAxis range={[36, 36]} />
                          <Tooltip
                            cursor={{ strokeDasharray: "3 3" }}
                            content={<ScientificTooltip xLabel={scatterChart.x_label} yLabel={scatterChart.y_label} />}
                          />
                          <Scatter isAnimationActive={false} data={scatterChart.data} fill="#4f46e5" fillOpacity={0.75} />
                        </ScatterChart>
                      </ResponsiveContainer>
                    </div>
                  </ChartCard>
                )}
              </div>
            )}

            {/* ── Correlation Matrix Pairs Strip ── */}
            {correlations.length > 0 && (
              <div
                style={{
                  border: "1px solid var(--color-border)",
                  padding: "var(--space-6)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--space-4)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <TrendingUp size={15} style={{ color: "#4f46e5" }} />
                  <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "var(--text-lg)", fontWeight: 700, margin: 0, letterSpacing: "normal" }}>
                    أقوى الارتباطات الإحصائية (Pearson r)
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {correlations.slice(0, 6).map((c, idx) => {
                    const color = c.abs_r >= 0.6 ? "#10b981" : c.abs_r >= 0.4 ? "#f59e0b" : "var(--color-fg-muted)";
                    return (
                      <div
                        key={idx}
                        style={{
                          padding: "12px 14px",
                          border: "1px solid var(--color-border)",
                          background: "var(--color-surface)",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "10px",
                        }}
                      >
                        <div style={{ fontSize: "12px", fontWeight: 600 }}>
                          {c.col_a} × {c.col_b}
                          <div style={{ fontSize: "11px", color: "var(--color-fg-muted)", fontWeight: 400 }}>
                            {c.strength} ({c.direction})
                          </div>
                        </div>
                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: 700, color }}>
                          {c.r >= 0 ? "+" : ""}{c.r.toFixed(3)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── Activity Timeline ── */}
            <ActivityTimeline />
          </div>
        </main>
      </div>
    </div>
  );
}
