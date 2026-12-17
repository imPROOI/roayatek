"use client";

import { useEffect, useState } from "react";
import { Sidebar } from "../components/Sidebar";
import { TopBar } from "../components/TopBar";
import { ChartCard } from "../components/ChartCard";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, PieChart, Pie, Cell, LineChart, Line, ScatterChart, Scatter,
  ReferenceLine, ZAxis,
} from "recharts";
import { Loader2, Settings2, BarChart2 } from "lucide-react";

const tooltipStyle: React.CSSProperties = {
  backgroundColor: "var(--color-bg)",
  border: "1px solid var(--color-border-strong)",
  borderRadius: 0,
  fontSize: "12px",
  color: "var(--color-fg)",
  fontFamily: "var(--font-sans)",
};

function formatCompact(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `${(val / 1_000).toFixed(1)}K`;
  if (Number.isInteger(val)) return val.toLocaleString("en-US");
  return val.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

interface ChartPoint {
  name?: string;
  value?: number;
  pct?: string;
  x?: number;
  y?: number;
}

interface ChartData {
  chart_type: string;
  label: string;
  title: string;
  x_label?: string;
  y_label?: string;
  aggregation_label?: string;
  sample_count?: number;
  stats?: Record<string, number>;
  data: ChartPoint[];
  colors: string[];
}

export default function ChartBuilder() {
  const [dataSummary, setDataSummary] = useState<Record<string, unknown> | null>(null);
  const [fileId, setFileId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chartData, setChartData] = useState<ChartData | null>(null);

  const [xColumn, setXColumn] = useState<string>("");
  const [yColumn, setYColumn] = useState<string>("");
  const [chartType, setChartType] = useState<string>("bar");
  const [aggregation, setAggregation] = useState<string>("sum");

  useEffect(() => {
    const summaryStr = localStorage.getItem("dataSummary");
    const idStr = localStorage.getItem("fileId");
    if (summaryStr) {
      try {
        const parsed = JSON.parse(summaryStr) as Record<string, unknown>;
        setDataSummary(parsed);
        const colNames = Object.keys((parsed.columns as Record<string, string>) || {});
        if (colNames.length > 0) {
          setXColumn(colNames[0]);
        }
      } catch { /* ignore */ }
    }
    if (idStr) {
      setFileId(Number(idStr));
    }
  }, []);

  const handleGenerate = async () => {
    if (!fileId || !xColumn) {
      setError("الرجاء رفع ملف أولاً واختيار عمود للمحور X");
      return;
    }
    if (chartType === "scatter" && !yColumn) {
      setError("يتطلب مخطط التشتت (Scatter) اختيار عمود رقمي للمحور Y");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const token = localStorage.getItem("token");
      const fileToken = localStorage.getItem("fileToken");

      const response = await fetch(`${apiUrl}/chart-data`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { "Authorization": `Bearer ${token}` } : {}),
          ...(fileToken ? { "X-File-Token": fileToken } : {}),
        },
        body: JSON.stringify({
          file_id: fileId,
          x_column: xColumn,
          y_column: yColumn || undefined,
          chart_type: chartType,
          aggregation: aggregation,
          file_token: fileToken || undefined,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        throw new Error(errData?.detail || "فشل توليد المخطط");
      }

      const data = (await response.json()) as ChartData;
      setChartData(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  };

  const renderChart = () => {
    if (!chartData) return null;
    const { chart_type, data, colors, stats } = chartData;
    const meanVal = stats?.mean;

    switch (chart_type) {
      case "bar":
      case "histogram":
        return (
          <ResponsiveContainer width="100%" height={330}>
            <BarChart data={data} margin={{ top: 16, right: 16, left: 14, bottom: 16 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
              <XAxis dataKey="name" axisLine={{ stroke: "var(--color-border)" }} tickLine={false} tick={{ fontSize: 11, fill: "var(--color-fg-muted)" }} />
              <YAxis tickFormatter={formatCompact} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "var(--color-fg-muted)" }} width={54} />
              <Tooltip cursor={{ fill: "var(--color-surface)", opacity: 0.6 }} contentStyle={tooltipStyle} />
              {chart_type === "bar" && meanVal !== undefined && (
                <ReferenceLine y={meanVal} stroke="#10b981" strokeDasharray="4 4" strokeWidth={1.5} />
              )}
              <Bar isAnimationActive={false} dataKey="value" name={chartData.y_label || "القيمة"} fill={colors[0] || "#4f46e5"} radius={[3, 3, 0, 0]} maxBarSize={44} />
            </BarChart>
          </ResponsiveContainer>
        );
      case "area":
        return (
          <ResponsiveContainer width="100%" height={330}>
            <AreaChart data={data} margin={{ top: 16, right: 16, left: 14, bottom: 16 }}>
              <defs>
                <linearGradient id="colorAreaBuilder" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={colors[0] || "#4f46e5"} stopOpacity={0.28} />
                  <stop offset="95%" stopColor={colors[0] || "#4f46e5"} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
              <XAxis dataKey="name" axisLine={{ stroke: "var(--color-border)" }} tickLine={false} tick={{ fontSize: 11, fill: "var(--color-fg-muted)" }} />
              <YAxis tickFormatter={formatCompact} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "var(--color-fg-muted)" }} width={54} />
              <Tooltip contentStyle={tooltipStyle} />
              {meanVal !== undefined && <ReferenceLine y={meanVal} stroke="#10b981" strokeDasharray="4 4" strokeWidth={1.5} />}
              <Area isAnimationActive={false} type="monotone" dataKey="value" name={chartData.y_label || "القيمة"} stroke={colors[0] || "#4f46e5"} strokeWidth={2} fillOpacity={1} fill="url(#colorAreaBuilder)" />
            </AreaChart>
          </ResponsiveContainer>
        );
      case "line":
        return (
          <ResponsiveContainer width="100%" height={330}>
            <LineChart data={data} margin={{ top: 16, right: 16, left: 14, bottom: 16 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
              <XAxis dataKey="name" axisLine={{ stroke: "var(--color-border)" }} tickLine={false} tick={{ fontSize: 11, fill: "var(--color-fg-muted)" }} />
              <YAxis tickFormatter={formatCompact} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "var(--color-fg-muted)" }} width={54} />
              <Tooltip contentStyle={tooltipStyle} />
              {meanVal !== undefined && <ReferenceLine y={meanVal} stroke="#10b981" strokeDasharray="4 4" strokeWidth={1.5} />}
              <Line isAnimationActive={false} type="monotone" dataKey="value" name={chartData.y_label || "القيمة"} stroke={colors[0] || "#4f46e5"} strokeWidth={2} dot={{ r: 3, fill: colors[0] || "#4f46e5" }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        );
      case "scatter":
        return (
          <ResponsiveContainer width="100%" height={330}>
            <ScatterChart margin={{ top: 16, right: 16, left: 14, bottom: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis type="number" dataKey="x" name={chartData.x_label} tickFormatter={formatCompact} tick={{ fontSize: 11, fill: "var(--color-fg-muted)" }} />
              <YAxis type="number" dataKey="y" name={chartData.y_label} tickFormatter={formatCompact} tick={{ fontSize: 11, fill: "var(--color-fg-muted)" }} width={54} />
              <ZAxis range={[40, 40]} />
              <Tooltip contentStyle={tooltipStyle} />
              <Scatter isAnimationActive={false} data={data} fill={colors[0] || "#4f46e5"} fillOpacity={0.75} />
            </ScatterChart>
          </ResponsiveContainer>
        );
      case "pie":
        return (
          <div>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Tooltip contentStyle={tooltipStyle} />
                <Pie
                  isAnimationActive={false}
                  data={data}
                  cx="50%" cy="50%"
                  innerRadius={62} outerRadius={96}
                  paddingAngle={2}
                  dataKey="value"
                  stroke="var(--color-bg)"
                  strokeWidth={2}
                >
                  {data.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "8px", marginTop: "12px" }}>
              {data.map((d, idx) => (
                <div key={`${d.name}-${idx}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 10px", border: "1px solid var(--color-border)", fontSize: "12px" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ width: "8px", height: "8px", background: colors[idx % colors.length], display: "inline-block" }} />
                    {d.name}
                  </span>
                  <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700 }}>{d.pct ?? d.value}</span>
                </div>
              ))}
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  const columnsMap = (dataSummary?.columns as Record<string, string>) || {};

  return (
    <div style={{ display: "flex", height: "100vh", background: "var(--color-bg)", overflow: "hidden" }}>
      <Sidebar />
      <main style={{ flex: 1, display: "flex", flexDirection: "column", height: "100vh", overflow: "hidden" }}>
        <TopBar />

        <div style={{ flex: 1, overflowY: "auto", padding: "var(--space-8)" }}>
          <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
            <div style={{ marginBottom: "var(--space-8)" }}>
              <h1 style={{ fontFamily: "var(--font-serif)", fontSize: "var(--text-3xl)", fontWeight: 700, marginBottom: "8px", letterSpacing: "normal" }}>
                صانع المخططات الإحصائية 📊
              </h1>
              <p style={{ color: "var(--color-fg-muted)", fontSize: "var(--text-base)" }}>
                أنشئ مخططات علمية دقيقة مع حساب المتوسط، الوسيط، التوزيع التكراري، ومعامل الارتباط الخطي.
              </p>
            </div>

            {!dataSummary ? (
              <div style={{ textAlign: "center", padding: "var(--space-8)", border: "1px dashed var(--color-border)", borderRadius: "8px", color: "var(--color-fg-muted)" }}>
                الرجاء رفع بيانات أولاً من الصفحة الرئيسية لتتمكن من إنشاء المخططات.
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "310px 1fr", gap: "var(--space-8)", alignItems: "start" }}>
                {/* Controls Sidebar */}
                <div style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", padding: "var(--space-6)", borderRadius: "8px" }}>
                  <h3 style={{ fontSize: "var(--text-lg)", fontWeight: 600, marginBottom: "var(--space-6)", display: "flex", alignItems: "center", gap: "8px" }}>
                    <Settings2 size={18} /> إعدادات المخطط
                  </h3>

                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "var(--text-sm)", fontWeight: 500, marginBottom: "8px" }}>
                        محور السينات (X-Axis)
                      </label>
                      <select
                        value={xColumn}
                        onChange={(e) => setXColumn(e.target.value)}
                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid var(--color-border)", background: "var(--color-bg)", color: "var(--color-fg)" }}
                      >
                        {Object.keys(columnsMap).map((colName) => (
                          <option key={colName} value={colName}>{colName}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "var(--text-sm)", fontWeight: 500, marginBottom: "8px" }}>
                        محور الصادات (Y-Axis)
                      </label>
                      <select
                        value={yColumn}
                        onChange={(e) => setYColumn(e.target.value)}
                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid var(--color-border)", background: "var(--color-bg)", color: "var(--color-fg)" }}
                      >
                        <option value="">-- عدد التكرارات (Count) --</option>
                        {Object.entries(columnsMap)
                          .filter(([, type]) => !String(type).includes("object") && !String(type).includes("datetime"))
                          .map(([colName]) => (
                            <option key={colName} value={colName}>{colName}</option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "var(--text-sm)", fontWeight: 500, marginBottom: "8px" }}>
                        نوع المخطط
                      </label>
                      <select
                        value={chartType}
                        onChange={(e) => setChartType(e.target.value)}
                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid var(--color-border)", background: "var(--color-bg)", color: "var(--color-fg)" }}
                      >
                        <option value="bar">أعمدة مقارنة (Bar)</option>
                        <option value="line">خطي زمني (Line)</option>
                        <option value="area">مساحي (Area)</option>
                        <option value="pie">دائري نسبي 100% (Pie)</option>
                        <option value="histogram">مدرج تكراري (Histogram)</option>
                        <option value="scatter">تشتت وارتباط (Scatter)</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "var(--text-sm)", fontWeight: 500, marginBottom: "8px" }}>
                        طريقة التجميع الإحصائي
                      </label>
                      <select
                        value={aggregation}
                        onChange={(e) => setAggregation(e.target.value)}
                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid var(--color-border)", background: "var(--color-bg)", color: "var(--color-fg)" }}
                        disabled={!yColumn || chartType === "scatter" || chartType === "histogram"}
                      >
                        <option value="sum">المجموع (Sum)</option>
                        <option value="mean">المتوسط الحسابي (Mean)</option>
                        <option value="median">الوسيط (Median)</option>
                        <option value="min">الحد الأدنى (Min)</option>
                        <option value="max">الحد الأعلى (Max)</option>
                        <option value="count">عدد السجلات (Count)</option>
                        <option value="none">بدون تجميع (القيم الخام)</option>
                      </select>
                    </div>

                    <button
                      onClick={handleGenerate}
                      disabled={loading || !fileId}
                      style={{
                        width: "100%",
                        padding: "10px",
                        background: "var(--color-fg)",
                        color: "var(--color-bg)",
                        border: "none",
                        borderRadius: "4px",
                        fontSize: "var(--text-sm)",
                        fontWeight: 600,
                        cursor: loading ? "not-allowed" : "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "8px",
                        marginTop: "var(--space-2)",
                      }}
                    >
                      {loading ? <Loader2 size={16} className="animate-spin" /> : <BarChart2 size={16} />}
                      توليد المخطط
                    </button>
                    {error && (
                      <p style={{ color: "#ef4444", fontSize: "var(--text-xs)", marginTop: "4px" }}>{error}</p>
                    )}
                  </div>
                </div>

                {/* Chart Display */}
                <div>
                  {chartData ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
                      <ChartCard
                        label={chartData.label}
                        title={chartData.title}
                        badge={chartData.sample_count ? `n = ${chartData.sample_count.toLocaleString("en-US")}` : undefined}
                        id="custom-chart"
                      >
                        <div style={{ direction: "ltr" }}>{renderChart()}</div>
                      </ChartCard>

                      {chartData.stats && Object.keys(chartData.stats).length > 0 && (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "10px", border: "1px solid var(--color-border)", padding: "14px", background: "var(--color-surface)" }}>
                          {Object.entries(chartData.stats).map(([k, v]) => {
                            const names: Record<string, string> = {
                              mean: "المتوسط",
                              median: "الوسيط",
                              min: "الأدنى",
                              max: "الأعلى",
                              total: "المجموع",
                              std: "الانحراف المعياري",
                              skewness: "الالتواء",
                              pearson_r: "معامل بيرسون (r)",
                              r_squared: "معامل التحديد (R²)",
                              mean_x: "متوسط X",
                              mean_y: "متوسط Y",
                            };
                            return (
                              <div key={k}>
                                <div style={{ fontSize: "11px", color: "var(--color-fg-muted)" }}>{names[k] || k}</div>
                                <div style={{ fontFamily: "var(--font-mono)", fontSize: "15px", fontWeight: 700 }}>
                                  {typeof v === "number" ? v.toLocaleString("en-US", { maximumFractionDigits: 3 }) : String(v)}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div
                      style={{
                        height: "400px",
                        border: "1px dashed var(--color-border)",
                        borderRadius: "8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "var(--color-fg-muted)",
                        flexDirection: "column",
                        gap: "16px",
                      }}
                    >
                      <BarChart2 size={48} opacity={0.5} />
                      <p>اختر الإعدادات واضغط على توليد المخطط</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
