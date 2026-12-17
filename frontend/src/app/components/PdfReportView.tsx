"use client";

import React from "react";
import {
  AreaChart, Area, ComposedChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  RadarChart, PolarGrid, PolarAngleAxis, Radar, ScatterChart, Scatter,
  XAxis, YAxis, CartesianGrid, ReferenceLine, ZAxis,
} from "recharts";
import type { AnalystReport, AllChartsData } from "../utils/reportGenerator";

interface PdfReportViewProps {
  report: AnalystReport;
  chartData?: AllChartsData | null;
  chartImages?: {
    area?: string;
    bar?: string;
    pie?: string;
  };
}

const severityColors: Record<string, { bg: string; border: string; dot: string; label: string }> = {
  high: { bg: "#fff5f5", border: "#fca5a5", dot: "#ef4444", label: "مرتفع" },
  medium: { bg: "#fffbeb", border: "#fcd34d", dot: "#f59e0b", label: "متوسط" },
  low: { bg: "#f0fdf4", border: "#86efac", dot: "#10b981", label: "منخفض" },
};

const PIE_PALETTE = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899", "#94a3b8"];

function scoreColor(s: number) {
  if (s >= 85) return "#10b981";
  if (s >= 65) return "#f59e0b";
  return "#ef4444";
}

function fmtCompact(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `${(val / 1_000).toFixed(1)}K`;
  if (Number.isInteger(val)) return val.toLocaleString("en-US");
  return val.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

function fmtNum(v: unknown, digits = 2): string {
  if (typeof v !== "number" || Number.isNaN(v)) return "—";
  return v.toLocaleString("en-US", { maximumFractionDigits: digits });
}

export const PdfReportView = React.forwardRef<HTMLDivElement, PdfReportViewProps>(
  ({ report, chartData, chartImages }, ref) => {
    const qColor = scoreColor(report.qualityScore);
    const hasLiveCharts = Boolean(
      chartData?.area_chart?.data?.length ||
      chartData?.bar_chart?.data?.length ||
      chartData?.pie_chart?.data?.length
    );
    const hasAnyCharts = hasLiveCharts || Boolean(chartImages?.area || chartImages?.bar || chartImages?.pie);

    // Dynamic section numbering
    let secNum = 1;
    const nextSec = () => String(secNum++).padStart(2, "0");
    const nExec = nextSec();
    const nAudit = nextSec();
    const nKpis = report.kpis.length > 0 ? nextSec() : null;
    const nStats = report.numericStatsList.length > 0 || report.categoricalProfiles.length > 0 ? nextSec() : null;
    const nCharts = hasAnyCharts ? nextSec() : null;
    const nCorr = report.correlations.length > 0 ? nextSec() : null;
    const nTrends = report.trends.length > 0 ? nextSec() : null;
    const nConcerns = nextSec();
    const nRecs = nextSec();

    const areaChart = chartData?.area_chart;
    const barChart = chartData?.bar_chart;
    const pieChart = chartData?.pie_chart;
    const histogramChart =
      chartData?.histogram_chart?.data?.length && areaChart?.chart_mode !== "histogram"
        ? chartData.histogram_chart
        : null;
    const scatterChart = chartData?.scatter_chart;
    const hasMovingAvg = Boolean(areaChart?.data?.some((d) => typeof d.movingAvg === "number"));

    return (
      <div
        ref={ref}
        dir="rtl"
        style={{
          width: "794px",
          background: "#ffffff",
          color: "#0a0a0a",
          fontFamily: "var(--font-sans)",
          fontSize: "12.5px",
          lineHeight: "1.75",
          padding: "0",
        }}
      >
        {/* ══ COVER HEADER ════════════════════════════════════ */}
        <div
          data-pdf-block="true"
          style={{
            background: "#0a0a0a",
            color: "#ffffff",
            padding: "48px 52px 40px",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "32px" }}>
            <span style={{ fontFamily: "var(--font-serif)", fontSize: "26px", fontWeight: 700, letterSpacing: "normal" }}>
              رؤيتك
            </span>
            <span
              style={{
                fontSize: "10px",
                fontWeight: 600,
                letterSpacing: "normal",
                color: "rgba(255,255,255,0.75)",
                border: "1px solid rgba(255,255,255,0.22)",
                padding: "4px 12px",
              }}
            >
              تقرير التحليل الإحصائي العلمي
            </span>
          </div>

          <h1
            dir="auto"
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "30px",
              fontWeight: 700,
              lineHeight: 1.25,
              letterSpacing: "normal",
              margin: "0 0 12px 0",
              maxWidth: "620px",
            }}
          >
            {report.filename}
          </h1>

          <div style={{ display: "flex", gap: "20px", color: "rgba(255,255,255,0.65)", fontSize: "11.5px", flexWrap: "wrap" }}>
            <span>تاريخ الإصدار: {report.generatedAt}</span>
            <span>·</span>
            <span>{report.rowCount.toLocaleString("en-US")} سجل نظيف</span>
            <span>·</span>
            <span>{report.columnCount} متغير</span>
            <span>·</span>
            <span>{report.numericStatsList.length} متغير رقمي</span>
          </div>
        </div>

        {/* ══ QUALITY BADGE BAR ═══════════════════════════════ */}
        <div
          data-pdf-block="true"
          style={{
            background: "#fafafa",
            borderBottom: "1px solid #e5e5e5",
            padding: "18px 52px",
            display: "flex",
            gap: "28px",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "50%",
                border: `3px solid ${qColor}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <span style={{ fontWeight: 700, fontSize: "14px", color: qColor }}>{report.qualityScore}%</span>
            </div>
            <div>
              <div style={{ fontSize: "10.5px", color: "#737373", fontWeight: 600, letterSpacing: "normal" }}>
                مؤشر جودة البيانات
              </div>
              <div style={{ fontSize: "13px", fontWeight: 700, color: qColor }}>
                {report.qualityScore >= 85 ? "موثوقية عالية" : report.qualityScore >= 65 ? "جيدة مع تحفظات" : "تتطلب مراجعة"}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: "26px" }}>
            {[
              { label: "السجلات (الأصل ← النهائي)", value: `${report.cleaningAudit.initialRows.toLocaleString("en-US")} ← ${report.rowCount.toLocaleString("en-US")}` },
              { label: "تكرارات محذوفة", value: report.cleaningAudit.duplicatesRemoved.toLocaleString("en-US") },
              { label: "خلايا معوّضة", value: report.cleaningAudit.imputedCells.toLocaleString("en-US") },
              { label: "أعمدة مستبعدة", value: report.droppedColumns.length },
            ].map((item) => (
              <div key={item.label}>
                <div style={{ fontSize: "10px", color: "#737373", letterSpacing: "normal" }}>{item.label}</div>
                <div style={{ fontSize: "15px", fontWeight: 700, color: "#0a0a0a", fontFamily: "var(--font-mono)" }}>{item.value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ══ BODY ════════════════════════════════════════════ */}
        <div style={{ padding: "32px 52px", display: "flex", flexDirection: "column", gap: "30px" }}>

          {/* ── 01. Executive Summary ── */}
          <section data-pdf-block="true">
            <SectionTitle number={nExec} title="الملخص التنفيذي" />
            <div style={{ borderRight: "3px solid #0a0a0a", paddingRight: "16px", marginTop: "14px" }}>
              <p style={{ fontSize: "13px", lineHeight: "1.9", color: "#171717", margin: 0 }}>
                {report.executiveSummary}
              </p>
            </div>
          </section>

          {/* ── 02. Methodology & Data Quality Audit ── */}
          <section data-pdf-block="true">
            <SectionTitle number={nAudit} title="منهجية المعالجة وتدقيق جودة البيانات" />
            <p style={{ fontSize: "11.5px", lineHeight: "1.8", color: "#404040", marginTop: "12px", marginBottom: "14px", background: "#fafafa", padding: "12px 14px", border: "1px solid #e5e5e5" }}>
              {report.methodologyNote}
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 270px", gap: "18px", alignItems: "center", border: "1px solid #e5e5e5", padding: "14px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#0a0a0a", marginBottom: "4px" }}>
                  تقييم الجودة عبر 6 محاور قياسية
                </div>
                {report.qualityAxes.map((ax) => (
                  <div key={ax.subject} style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "11px" }}>
                    <span style={{ width: "110px", color: "#262626", fontWeight: 600 }}>{ax.subject}</span>
                    <div style={{ flex: 1, height: "6px", background: "#f3f4f6", overflow: "hidden" }}>
                      <div style={{ width: `${ax.value}%`, height: "100%", background: scoreColor(ax.value) }} />
                    </div>
                    <span style={{ width: "36px", textAlign: "left", fontFamily: "var(--font-mono)", fontWeight: 700, color: scoreColor(ax.value) }}>
                      {ax.value}%
                    </span>
                  </div>
                ))}
              </div>
              <div style={{ direction: "ltr", display: "flex", justifyContent: "center" }}>
                <RadarChart width={260} height={190} data={report.qualityAxes} cx="50%" cy="50%" outerRadius="68%">
                  <PolarGrid stroke="#e5e7eb" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: "#374151", fontSize: 9.5 }} />
                  <Radar dataKey="value" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.2} strokeWidth={1.8} isAnimationActive={false} />
                </RadarChart>
              </div>
            </div>
          </section>

          {/* ── 03. KPIs ── */}
          {nKpis && (
            <section data-pdf-block="true">
              <SectionTitle number={nKpis} title="مؤشرات الأداء الرئيسية (KPIs)" />
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, 1fr)",
                  border: "1px solid #e5e5e5",
                  marginTop: "14px",
                }}
              >
                {report.kpis.map((kpi, i) => (
                  <div
                    key={i}
                    style={{
                      padding: "16px 20px",
                      borderLeft: i % 2 === 0 ? "none" : "1px solid #e5e5e5",
                      borderBottom: i < report.kpis.length - 2 ? "1px solid #e5e5e5" : "none",
                      background: i % 4 === 0 || i % 4 === 3 ? "#fafafa" : "#ffffff",
                    }}
                  >
                    <div style={{ fontSize: "10.5px", color: "#525252", fontWeight: 600, marginBottom: "6px" }}>
                      {kpi.title}
                    </div>
                    <div style={{ fontSize: "24px", fontWeight: 700, fontFamily: "var(--font-mono)", marginBottom: "6px", color: "#0a0a0a" }}>
                      {kpi.value}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span
                        style={{
                          display: "inline-block",
                          width: "6px",
                          height: "6px",
                          borderRadius: "50%",
                          background: kpi.trendUp ? "#10b981" : "#ef4444",
                        }}
                      />
                      <span style={{ fontSize: "11px", color: kpi.trendUp ? "#059669" : "#dc2626", fontWeight: 500 }}>
                        {kpi.trend}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ── 04. Descriptive Statistics Table ── */}
          {nStats && (
            <section data-pdf-block="true">
              <SectionTitle number={nStats} title="التحليل الإحصائي الوصفي للمتغيرات" />
              {report.numericStatsList.length > 0 && (
                <div style={{ marginTop: "14px", overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "10.5px" }}>
                    <thead>
                      <tr style={{ background: "#0a0a0a", color: "#ffffff" }}>
                        {["المتغير", "n", "المتوسط", "الوسيط", "الانحراف σ", "الأدنى", "Q1", "Q3", "الأقصى", "الالتواء", "الشواذ"].map((h) => (
                          <th key={h} style={{ padding: "7px 6px", textAlign: "right", fontWeight: 600, whiteSpace: "nowrap" }}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {report.numericStatsList.map((st, idx) => (
                        <tr key={st.column} style={{ background: idx % 2 === 0 ? "#ffffff" : "#fafafa", borderBottom: "1px solid #e5e5e5" }}>
                          <td style={{ padding: "7px 6px", fontWeight: 700, color: "#0a0a0a" }}>{st.column}</td>
                          <td style={{ padding: "7px 6px", fontFamily: "var(--font-mono)" }}>{st.count ?? report.rowCount}</td>
                          <td style={{ padding: "7px 6px", fontFamily: "var(--font-mono)" }}>{fmtNum(st.mean)}</td>
                          <td style={{ padding: "7px 6px", fontFamily: "var(--font-mono)", fontWeight: 600 }}>{fmtNum(st.median)}</td>
                          <td style={{ padding: "7px 6px", fontFamily: "var(--font-mono)" }}>{fmtNum(st.std)}</td>
                          <td style={{ padding: "7px 6px", fontFamily: "var(--font-mono)" }}>{fmtNum(st.min)}</td>
                          <td style={{ padding: "7px 6px", fontFamily: "var(--font-mono)" }}>{fmtNum(st.q1)}</td>
                          <td style={{ padding: "7px 6px", fontFamily: "var(--font-mono)" }}>{fmtNum(st.q3)}</td>
                          <td style={{ padding: "7px 6px", fontFamily: "var(--font-mono)" }}>{fmtNum(st.max)}</td>
                          <td style={{ padding: "7px 6px", fontFamily: "var(--font-mono)", color: Math.abs(st.skewness ?? 0) > 1.5 ? "#d97706" : "#374151" }}>
                            {fmtNum(st.skewness)}
                          </td>
                          <td style={{ padding: "7px 6px", fontFamily: "var(--font-mono)", color: (st.outlier_pct ?? 0) >= 5 ? "#dc2626" : "#374151" }}>
                            {st.outlier_count !== undefined ? `${st.outlier_count} (${st.outlier_pct ?? 0}%)` : "0"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {(report.categoricalProfiles.length > 0 || report.dateProfiles.length > 0) && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "14px" }}>
                  {report.categoricalProfiles.slice(0, 4).map((cat) => (
                    <div key={cat.column} style={{ border: "1px solid #e5e5e5", padding: "10px 12px", background: "#fafafa", fontSize: "11px" }}>
                      <div style={{ fontWeight: 700, marginBottom: "4px" }}>
                        {cat.column} <span style={{ color: "#737373", fontWeight: 400 }}>({cat.uniqueCount} فئة فريدة)</span>
                      </div>
                      <div style={{ color: "#404040" }}>
                        الأبرز:{" "}
                        {cat.topValues.slice(0, 3).map((v) => `${v.name} (${v.pct}%)`).join(" · ")}
                      </div>
                    </div>
                  ))}
                  {report.dateProfiles.map((dt) => (
                    <div key={dt.column} style={{ border: "1px solid #e5e5e5", padding: "10px 12px", background: "#fafafa", fontSize: "11px" }}>
                      <div style={{ fontWeight: 700, marginBottom: "4px" }}>
                        النطاق الزمني: {dt.column}
                      </div>
                      <div style={{ color: "#404040", fontFamily: "var(--font-mono)" }}>
                        {dt.minDate} ← {dt.maxDate} ({dt.spanDays} يوم)
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ── 05. Scientific Charts (High-DPI Inline Light Mode) ── */}
          {nCharts && (
            <section style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              <div data-pdf-block="true">
                <SectionTitle number={nCharts} title="الرسوم البيانية وتفسيرها العلمي" />
              </div>

              {hasLiveCharts ? (
                <>
                  {/* Area / Trend Chart */}
                  {areaChart && areaChart.data.length > 0 && (
                    <div data-pdf-block="true" style={{ border: "1px solid #e5e5e5", padding: "16px", background: "#ffffff" }}>
                      <div style={{ fontSize: "10.5px", color: "#737373", fontWeight: 600 }}>{areaChart.label}</div>
                      <div style={{ fontSize: "14px", fontWeight: 700, marginBottom: "4px" }}>{areaChart.title}</div>
                      {areaChart.description && (
                        <div style={{ fontSize: "11px", color: "#525252", marginBottom: "12px" }}>{areaChart.description}</div>
                      )}
                      <div style={{ direction: "ltr", display: "flex", justifyContent: "center" }}>
                        {hasMovingAvg ? (
                          <ComposedChart width={650} height={220} data={areaChart.data} margin={{ top: 12, right: 16, bottom: 8, left: 10 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                            <XAxis dataKey="name" tick={{ fill: "#4b5563", fontSize: 10 }} tickLine={false} />
                            <YAxis tickFormatter={fmtCompact} tick={{ fill: "#4b5563", fontSize: 10 }} tickLine={false} width={48} />
                            {areaChart.mean_value !== undefined && (
                              <ReferenceLine y={areaChart.mean_value} stroke="#10b981" strokeDasharray="4 4" strokeWidth={1.5} />
                            )}
                            <Area isAnimationActive={false} type="monotone" dataKey="value" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.14} strokeWidth={2} />
                            <Line isAnimationActive={false} type="monotone" dataKey="movingAvg" stroke="#f59e0b" strokeWidth={1.75} strokeDasharray="4 3" dot={false} />
                          </ComposedChart>
                        ) : (
                          <AreaChart width={650} height={220} data={areaChart.data} margin={{ top: 12, right: 16, bottom: 8, left: 10 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                            <XAxis dataKey="name" tick={{ fill: "#4b5563", fontSize: 10 }} tickLine={false} />
                            <YAxis tickFormatter={fmtCompact} tick={{ fill: "#4b5563", fontSize: 10 }} tickLine={false} width={48} />
                            <Area isAnimationActive={false} type="monotone" dataKey="value" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.16} strokeWidth={2} />
                          </AreaChart>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Bar + Pie Side-by-Side */}
                  {(barChart?.data?.length || pieChart?.data?.length) && (
                    <div data-pdf-block="true" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                      {barChart && barChart.data.length > 0 && (
                        <div style={{ border: "1px solid #e5e5e5", padding: "14px", background: "#ffffff" }}>
                          <div style={{ fontSize: "10px", color: "#737373", fontWeight: 600 }}>{barChart.label}</div>
                          <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "4px" }}>{barChart.title}</div>
                          {barChart.description && (
                            <div style={{ fontSize: "10.5px", color: "#525252", marginBottom: "10px" }}>{barChart.description}</div>
                          )}
                          <div style={{ direction: "ltr" }}>
                            <BarChart width={305} height={200} data={barChart.data} margin={{ top: 8, right: 8, bottom: 8, left: 4 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                              <XAxis dataKey="name" tick={{ fill: "#4b5563", fontSize: 9.5 }} tickLine={false} />
                              <YAxis tickFormatter={fmtCompact} tick={{ fill: "#4b5563", fontSize: 9.5 }} tickLine={false} width={42} />
                              {barChart.mean_value !== undefined && (
                                <ReferenceLine y={barChart.mean_value} stroke="#10b981" strokeDasharray="4 4" />
                              )}
                              <Bar isAnimationActive={false} dataKey="value" fill="#4f46e5" radius={[2, 2, 0, 0]} />
                            </BarChart>
                          </div>
                        </div>
                      )}

                      {pieChart && pieChart.data.length > 0 && (
                        <div style={{ border: "1px solid #e5e5e5", padding: "14px", background: "#ffffff" }}>
                          <div style={{ fontSize: "10px", color: "#737373", fontWeight: 600 }}>{pieChart.label}</div>
                          <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "4px" }}>{pieChart.title}</div>
                          {pieChart.description && (
                            <div style={{ fontSize: "10.5px", color: "#525252", marginBottom: "6px" }}>{pieChart.description}</div>
                          )}
                          <div style={{ direction: "ltr", display: "flex", justifyContent: "center" }}>
                            <PieChart width={220} height={155}>
                              <Pie isAnimationActive={false} data={pieChart.data} cx="50%" cy="50%" innerRadius={38} outerRadius={62} paddingAngle={2} dataKey="value" stroke="#ffffff" strokeWidth={1.5}>
                                {pieChart.data.map((_, idx) => (
                                  <Cell key={idx} fill={(pieChart.colors || PIE_PALETTE)[idx % PIE_PALETTE.length]} />
                                ))}
                              </Pie>
                            </PieChart>
                          </div>
                          <div style={{ display: "flex", flexDirection: "column", gap: "3px", marginTop: "4px", fontSize: "10.5px" }}>
                            {pieChart.data.map((d, idx) => (
                              <div key={`${d.name}-${idx}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                  <span style={{ width: "8px", height: "8px", background: (pieChart.colors || PIE_PALETTE)[idx % PIE_PALETTE.length], display: "inline-block" }} />
                                  {d.fullName || d.name}
                                </span>
                                <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700 }}>
                                  {fmtNum(d.value)} ({d.pct})
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Histogram + Scatter when available */}
                  {(histogramChart?.data?.length || scatterChart?.data?.length) && (
                    <div data-pdf-block="true" style={{ display: "grid", gridTemplateColumns: histogramChart && scatterChart ? "1fr 1fr" : "1fr", gap: "16px" }}>
                      {histogramChart && histogramChart.data.length > 0 && (
                        <div style={{ border: "1px solid #e5e5e5", padding: "14px", background: "#ffffff" }}>
                          <div style={{ fontSize: "10px", color: "#737373", fontWeight: 600 }}>{histogramChart.label}</div>
                          <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "4px" }}>{histogramChart.title}</div>
                          {histogramChart.description && (
                            <div style={{ fontSize: "10.5px", color: "#525252", marginBottom: "8px" }}>{histogramChart.description}</div>
                          )}
                          <div style={{ direction: "ltr", display: "flex", justifyContent: "center" }}>
                            <BarChart width={scatterChart ? 305 : 640} height={190} data={histogramChart.data} barCategoryGap={2}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                              <XAxis dataKey="name" tick={{ fill: "#4b5563", fontSize: 9 }} tickLine={false} />
                              <YAxis tickFormatter={fmtCompact} tick={{ fill: "#4b5563", fontSize: 9.5 }} tickLine={false} width={40} />
                              <Bar isAnimationActive={false} dataKey="value" fill="#0ea5e9" radius={[2, 2, 0, 0]} />
                            </BarChart>
                          </div>
                        </div>
                      )}
                      {scatterChart && scatterChart.data.length > 0 && (
                        <div style={{ border: "1px solid #e5e5e5", padding: "14px", background: "#ffffff" }}>
                          <div style={{ fontSize: "10px", color: "#737373", fontWeight: 600 }}>{scatterChart.label}</div>
                          <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "4px" }}>{scatterChart.title}</div>
                          {scatterChart.description && (
                            <div style={{ fontSize: "10.5px", color: "#525252", marginBottom: "8px" }}>{scatterChart.description}</div>
                          )}
                          <div style={{ direction: "ltr", display: "flex", justifyContent: "center" }}>
                            <ScatterChart width={histogramChart ? 305 : 640} height={190} margin={{ top: 8, right: 12, bottom: 8, left: 6 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                              <XAxis type="number" dataKey="x" tickFormatter={fmtCompact} tick={{ fill: "#4b5563", fontSize: 9.5 }} />
                              <YAxis type="number" dataKey="y" tickFormatter={fmtCompact} tick={{ fill: "#4b5563", fontSize: 9.5 }} width={42} />
                              <ZAxis range={[28, 28]} />
                              <Scatter isAnimationActive={false} data={scatterChart.data} fill="#4f46e5" fillOpacity={0.75} />
                            </ScatterChart>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div data-pdf-block="true" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  {chartImages?.area && <img src={chartImages.area} alt="area chart" style={{ width: "100%", border: "1px solid #e5e5e5" }} />}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                    {chartImages?.bar && <img src={chartImages.bar} alt="bar chart" style={{ width: "100%", border: "1px solid #e5e5e5" }} />}
                    {chartImages?.pie && <img src={chartImages.pie} alt="pie chart" style={{ width: "100%", border: "1px solid #e5e5e5" }} />}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ── 06. Correlations ── */}
          {nCorr && (
            <section data-pdf-block="true">
              <SectionTitle number={nCorr} title="تحليل الارتباط الخطي بين المتغيرات (Pearson r)" />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "10px", marginTop: "14px" }}>
                {report.correlations.slice(0, 6).map((c, i) => (
                  <div key={i} style={{ padding: "10px 14px", border: "1px solid #e5e5e5", background: "#fafafa", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontSize: "12px", fontWeight: 700 }}>{c.col_a} × {c.col_b}</div>
                      <div style={{ fontSize: "10.5px", color: "#525252" }}>ارتباط {c.strength} ({c.direction}) · R² = {(c.r * c.r * 100).toFixed(1)}%</div>
                    </div>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: 700, color: c.abs_r >= 0.6 ? "#10b981" : c.abs_r >= 0.4 ? "#d97706" : "#525252" }}>
                      {c.r >= 0 ? "+" : ""}{c.r.toFixed(3)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ── 07. Trends ── */}
          {nTrends && (
            <section data-pdf-block="true">
              <SectionTitle number={nTrends} title="الاتجاهات والأنماط المرصودة" />
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "14px" }}>
                {report.trends.map((trend, i) => (
                  <div key={i} style={{ display: "flex", gap: "12px", padding: "10px 14px", background: "#fafafa", borderRight: "2px solid #0a0a0a" }}>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "#737373", fontWeight: 600 }}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <p style={{ fontSize: "12px", color: "#0a0a0a", margin: 0 }}>{trend}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ── 08. Concerns & Scientific Limitations ── */}
          <section data-pdf-block="true">
            <SectionTitle
              number={nConcerns}
              title="تشخيص القيم الشاذة والتحفظات المنهجية"
              badge={{ label: `${report.concerns.length} ملاحظة`, color: "#d97706" }}
            />
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "14px" }}>
              {report.concerns.map((c, i) => {
                const s = severityColors[c.severity];
                return (
                  <div key={i} style={{ padding: "12px 16px", background: s.bg, border: `1px solid ${s.border}`, display: "flex", gap: "12px" }}>
                    <div style={{ paddingTop: "5px" }}>
                      <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: s.dot }} />
                    </div>
                    <div>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "4px" }}>
                        <span style={{ fontSize: "12.5px", fontWeight: 700 }}>{c.title}</span>
                        <span style={{ fontSize: "9px", fontWeight: 600, color: s.dot, border: `1px solid ${s.dot}`, padding: "1px 6px" }}>
                          {s.label}
                        </span>
                      </div>
                      <p style={{ fontSize: "11.5px", color: "#404040", margin: 0 }}>{c.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {report.scientificLimitations.length > 0 && (
              <div style={{ marginTop: "12px", padding: "12px 14px", border: "1px dashed #d4d4d4", background: "#fafafa" }}>
                <div style={{ fontSize: "11px", fontWeight: 700, marginBottom: "4px", color: "#262626" }}>حدود الدراسة المنهجية:</div>
                {report.scientificLimitations.map((lim, idx) => (
                  <div key={idx} style={{ fontSize: "11px", color: "#525252" }}>• {lim}</div>
                ))}
              </div>
            )}
          </section>

          {/* ── 09. Recommendations & KPIs ── */}
          <section data-pdf-block="true">
            <SectionTitle number={nRecs} title="التوصيات العلمية ومؤشرات المتابعة" />
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "14px" }}>
              {report.recommendations.map((r, i) => (
                <div key={i} style={{ display: "flex", gap: "14px", padding: "12px 16px", border: "1px solid #e5e5e5", background: "#ffffff" }}>
                  <div
                    style={{
                      width: "26px",
                      height: "26px",
                      flexShrink: 0,
                      background: "#0a0a0a",
                      color: "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontFamily: "var(--font-mono)",
                      fontSize: "11.5px",
                      fontWeight: 700,
                    }}
                  >
                    {String(r.priority).padStart(2, "0")}
                  </div>
                  <div>
                    <div style={{ fontSize: "12.5px", fontWeight: 700, marginBottom: "4px" }}>{r.title}</div>
                    <p style={{ fontSize: "11.5px", color: "#525252", margin: 0 }}>{r.detail}</p>
                  </div>
                </div>
              ))}
            </div>

            {report.recommendedKpis.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "8px", marginTop: "14px" }}>
                {report.recommendedKpis.map((kpi, i) => (
                  <div key={i} style={{ display: "flex", gap: "10px", padding: "8px 12px", border: "1px solid #e5e5e5", alignItems: "center", background: "#fafafa" }}>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: "10px", color: "#737373" }}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span style={{ fontSize: "11.5px", color: "#0a0a0a", fontWeight: 500 }}>{kpi}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* ══ FOOTER ══════════════════════════════════════════ */}
        <div
          data-pdf-block="true"
          style={{
            borderTop: "1px solid #e5e5e5",
            padding: "16px 52px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            background: "#fafafa",
            fontSize: "10.5px",
            color: "#737373",
          }}
        >
          <div>
            صُدِر بواسطة منصة <strong style={{ color: "#0a0a0a" }}>رؤيتك</strong> للتحليل الإحصائي بالذكاء الاصطناعي
          </div>
          <div style={{ fontFamily: "var(--font-mono)" }}>{report.generatedAt}</div>
        </div>
      </div>
    );
  }
);

PdfReportView.displayName = "PdfReportView";

function SectionTitle({
  number,
  title,
  badge,
}: {
  number: string;
  title: string;
  badge?: { label: string; color: string };
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "12px",
        borderBottom: "1px solid #e5e5e5",
        paddingBottom: "8px",
      }}
    >
      <span
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: "10.5px",
          color: "#737373",
          fontWeight: 700,
          flexShrink: 0,
        }}
      >
        {number}
      </span>
      <h2
        style={{
          fontFamily: "var(--font-serif)",
          fontSize: "15.5px",
          fontWeight: 700,
          letterSpacing: "normal",
          margin: 0,
          flex: 1,
          color: "#0a0a0a",
        }}
      >
        {title}
      </h2>
      {badge && (
        <span
          style={{
            fontSize: "10px",
            fontWeight: 600,
            color: badge.color,
            border: `1px solid ${badge.color}`,
            padding: "2px 8px",
            flexShrink: 0,
          }}
        >
          {badge.label}
        </span>
      )}
    </div>
  );
}
