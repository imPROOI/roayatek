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
const FALLBACK_COLORS = ["var(--color-fg)", "var(--color-fg-muted)", "var(--color-border-strong)"];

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

/* ── Dashboard ───────────────────────────────────────────── */
export default function Dashboard() {
  const [aiInsights, setAiInsights] = useState<AiInsights | null>(null);
  const [areaChart, setAreaChart] = useState<ChartDataSet | null>(null);
  const [barChart, setBarChart] = useState<ChartDataSet | null>(null);
  const [pieChart, setPieChart] = useState<ChartDataSet & { colors: string[] } | null>(null);
  const [kpis, setKpis] = useState<KpiData[]>([]);
  const [dataSummary, setDataSummary] = useState<{
    rows?: number;
    columns?: number | Record<string, string>;
    source?: string;
    row_count?: number;
    column_count?: number;
    numeric_stats?: Record<string, { sum: number; mean: number; min: number; max: number }>;
    alerts?: { type: string; message: string }[];
  } | null>(null);
  const [fileId, setFileId] = useState<number | null>(null);

  useEffect(() => {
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
    : (dataSummary?.columns && typeof dataSummary.columns === "object")
    ? Object.keys(dataSummary.columns).length
    : 9;

  const panelColumns = (dataSummary?.columns && typeof dataSummary.columns === "object" && !Array.isArray(dataSummary.columns))
    ? Object.entries(dataSummary.columns as Record<string, string>).map(([name, dtype]) => {
        const typeStr = String(dtype).toLowerCase();
        const type = (typeStr.includes("int") || typeStr.includes("float") || typeStr.includes("number")) ? "numeric" as const
                   : (typeStr.includes("datetime") || typeStr.includes("date")) ? "date" as const : "text" as const;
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
      })
    : undefined;


  // ── Build analyst report ─────────────────────────────────
  const analystReport = useMemo(() => generateAnalystReport({
    dataSummary: dataSummary as Record<string, unknown> | null,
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
        <TopBar />

        {/* Status Strip */}
        <StatusStrip
          qualityScore={dataSummary ? 92 : 85}
          rows={rowCount}
          columns={columnCount}
          lastUpdated={new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" })}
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
              className="kpi-grid"
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${Math.max(displayKpis.length, 1)}, 1fr)`,
                gap: "0",
                borderTop: "1px solid var(--color-border)",
              }}
            >
              {displayKpis.map((kpi, idx) => (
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
              className="charts-row-1"
              style={{
                display: "grid",
                gap: "var(--space-8)",
              }}
            >
              {/* Area chart */}
              <ChartCard label={areaLabel} title={areaTitle}>
                <div id="chart-area" className="chart-area-height" style={{ height: "280px", width: "100%", direction: "ltr" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={areaData} margin={{ top: 4, right: 0, bottom: 0, left: -16 }}>
                      <defs>
                        <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--color-fg)" stopOpacity={0.06} />
                          <stop offset="95%" stopColor="var(--color-fg)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} strokeOpacity={0.6} />
                      <XAxis dataKey="name" tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }} tickLine={false} axisLine={false} />
                      <Tooltip cursor={{ fill: "var(--color-border)", opacity: 0.4 }} contentStyle={tooltipStyle} itemStyle={{ color: "var(--color-fg)", fontWeight: 600 }} />
                      <Area isAnimationActive={false} type="monotone" dataKey="value" stroke="var(--color-fg)" strokeWidth={1.5} fillOpacity={1} fill="url(#colorRevenue)" dot={false} activeDot={{ r: 3, fill: "var(--color-fg)", strokeWidth: 0 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>

              {/* Radar Chart */}
              <RadarSection />
            </div>

            {/* ── Charts Row 2: Donut + Data Summary ── */}
            <div
              className="charts-row-2"
              style={{
                display: "grid",
                gap: "var(--space-8)",
              }}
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
                columns={panelColumns as any}
                totalRows={rowCount}
                totalColumns={columnCount}
              />
            </div>

            {/* ── Bar Chart ── */}
            <ChartCard label={barLabel} title={barTitle}>
              <div id="chart-bar" style={{ height: "220px", width: "100%", direction: "ltr" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} barSize={28} margin={{ top: 4, right: 0, bottom: 0, left: -16 }}>
                    <XAxis dataKey="name" tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }} tickLine={false} axisLine={{ stroke: "var(--color-border)" }} />
                    <YAxis tick={{ fill: "var(--color-fg-muted)", fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: "var(--color-border)", opacity: 0.4 }} contentStyle={tooltipStyle} />
                    <Bar isAnimationActive={false} dataKey="value" fill="var(--color-fg)" radius={[2, 2, 0, 0]} />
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
