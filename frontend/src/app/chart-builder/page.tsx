"use client";

import { useEffect, useState } from "react";
import { Sidebar } from "../components/Sidebar";
import { TopBar } from "../components/TopBar";
import { ChartCard } from "../components/ChartCard";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, PieChart, Pie, Cell, LineChart, Line
} from "recharts";
import { Loader2, Settings2, BarChart2 } from "lucide-react";

const tooltipStyle: React.CSSProperties = {
  backgroundColor: "var(--color-bg)",
  border: "1px solid var(--color-border-strong)",
  borderRadius: 0,
  fontSize: "12px",
  color: "var(--color-fg)",
  fontFamily: "var(--font-mono)",
};

interface ChartData {
  chart_type: string;
  label: string;
  title: string;
  data: { name: string; value: number }[];
  colors: string[];
}

export default function ChartBuilder() {
  const [dataSummary, setDataSummary] = useState<any>(null);
  const [fileId, setFileId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chartData, setChartData] = useState<ChartData | null>(null);

  // Form State
  const [xColumn, setXColumn] = useState<string>("");
  const [yColumn, setYColumn] = useState<string>("");
  const [chartType, setChartType] = useState<string>("bar");
  const [aggregation, setAggregation] = useState<string>("sum");

  useEffect(() => {
    const summaryStr = localStorage.getItem("dataSummary");
    const idStr = localStorage.getItem("fileId");
    if (summaryStr) {
      try {
        const parsed = JSON.parse(summaryStr);
        setDataSummary(parsed);
        const colNames = Object.keys(parsed.columns || {});
        if (colNames.length > 0) {
          setXColumn(colNames[0]);
        }
      } catch (e) {}
    }
    if (idStr) {
      setFileId(Number(idStr));
    }
  }, []);

  const handleGenerate = async () => {
    if (!fileId || !xColumn) {
      setError("الرجاء اختيار ملف وعمود X على الأقل");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const token = localStorage.getItem("token");

      const response = await fetch(`${apiUrl}/chart-data`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { "Authorization": `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          file_id: fileId,
          x_column: xColumn,
          y_column: yColumn || undefined,
          chart_type: chartType,
          aggregation: aggregation
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        throw new Error(errData?.detail || "فشل توليد المخطط");
      }

      const data = await response.json();
      setChartData(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const renderChart = () => {
    if (!chartData) return null;
    const { chart_type, data, colors } = chartData;

    switch (chart_type) {
      case "bar":
        return (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--color-fg-muted)" }} dy={10} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--color-fg-muted)" }} dx={-10} />
              <Tooltip cursor={{ fill: "var(--color-surface)" }} contentStyle={tooltipStyle} />
              <Bar dataKey="value" fill={colors[0] || "var(--color-fg)"} radius={[2, 2, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        );
      case "area":
        return (
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={colors[0] || "var(--color-fg)"} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={colors[0] || "var(--color-fg)"} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--color-fg-muted)" }} dy={10} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--color-fg-muted)" }} dx={-10} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area type="monotone" dataKey="value" stroke={colors[0] || "var(--color-fg)"} strokeWidth={2} fillOpacity={1} fill="url(#colorArea)" />
            </AreaChart>
          </ResponsiveContainer>
        );
      case "line":
        return (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--color-fg-muted)" }} dy={10} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--color-fg-muted)" }} dx={-10} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line type="monotone" dataKey="value" stroke={colors[0] || "var(--color-fg)"} strokeWidth={2} dot={{ r: 3, fill: colors[0] }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        );
      case "pie":
        return (
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Tooltip contentStyle={tooltipStyle} />
              <Pie
                data={data}
                cx="50%" cy="50%"
                innerRadius={60} outerRadius={90}
                paddingAngle={2}
                dataKey="value"
                stroke="var(--color-bg)"
                strokeWidth={2}
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        );
      default:
        return null;
    }
  };

  return (
    <div style={{ display: "flex", height: "100vh", background: "var(--color-bg)", overflow: "hidden" }}>
      <Sidebar />
      <main style={{ flex: 1, display: "flex", flexDirection: "column", height: "100vh", overflow: "hidden" }}>
        <TopBar />
        
        <div style={{ 
          flex: 1, 
          overflowY: "auto", 
          padding: "var(--space-8)",
        }}>
          <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
            
            <div style={{ marginBottom: "var(--space-8)" }}>
              <h1 style={{ fontFamily: "var(--font-serif)", fontSize: "var(--text-3xl)", fontWeight: 700, marginBottom: "8px" }}>
                صانع المخططات 📊
              </h1>
              <p style={{ color: "var(--color-fg-muted)", fontSize: "var(--text-base)" }}>
                قم ببناء مخططات تفاعلية مخصصة من بياناتك عن طريق تحديد المحاور ونوع التجميع.
              </p>
            </div>

            {!dataSummary ? (
              <div style={{ textAlign: "center", padding: "var(--space-8)", border: "1px dashed var(--color-border)", borderRadius: "8px", color: "var(--color-fg-muted)" }}>
                الرجاء رفع بيانات أولاً من الصفحة الرئيسية لتتمكن من إنشاء المخططات.
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: "var(--space-8)", alignItems: "start" }}>
                
                {/* Controls Sidebar */}
                <div style={{ 
                  background: "var(--color-surface)", 
                  border: "1px solid var(--color-border)", 
                  padding: "var(--space-6)", 
                  borderRadius: "8px" 
                }}>
                  <h3 style={{ fontSize: "var(--text-lg)", fontWeight: 600, marginBottom: "var(--space-6)", display: "flex", alignItems: "center", gap: "8px" }}>
                    <Settings2 size={18} /> إعدادات المخطط
                  </h3>

                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
                    
                    {/* X Axis */}
                    <div>
                      <label style={{ display: "block", fontSize: "var(--text-sm)", fontWeight: 500, marginBottom: "8px" }}>
                        محور السينات (X-Axis)
                      </label>
                      <select 
                        value={xColumn} 
                        onChange={(e) => setXColumn(e.target.value)}
                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid var(--color-border)", background: "var(--color-bg)", color: "var(--color-fg)" }}
                      >
                        {Object.keys(dataSummary.columns || {}).map((colName) => (
                          <option key={colName} value={colName}>{colName}</option>
                        ))}
                      </select>
                    </div>

                    {/* Y Axis */}
                    <div>
                      <label style={{ display: "block", fontSize: "var(--text-sm)", fontWeight: 500, marginBottom: "8px" }}>
                        محور الصادات (Y-Axis) - اختياري
                      </label>
                      <select 
                        value={yColumn} 
                        onChange={(e) => setYColumn(e.target.value)}
                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid var(--color-border)", background: "var(--color-bg)", color: "var(--color-fg)" }}
                      >
                        <option value="">-- عدد التكرارات (Count) --</option>
                        {Object.entries(dataSummary.columns || {})
                          .filter(([_, type]) => type !== "object" && type !== "datetime64[ns]")
                          .map(([colName]) => (
                            <option key={colName} value={colName}>{colName}</option>
                          ))}
                      </select>
                    </div>

                    {/* Chart Type */}
                    <div>
                      <label style={{ display: "block", fontSize: "var(--text-sm)", fontWeight: 500, marginBottom: "8px" }}>
                        نوع المخطط
                      </label>
                      <select 
                        value={chartType} 
                        onChange={(e) => setChartType(e.target.value)}
                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid var(--color-border)", background: "var(--color-bg)", color: "var(--color-fg)" }}
                      >
                        <option value="bar">أعمدة (Bar)</option>
                        <option value="line">خطي (Line)</option>
                        <option value="area">مساحي (Area)</option>
                        <option value="pie">دائري (Pie)</option>
                      </select>
                    </div>

                    {/* Aggregation */}
                    <div>
                      <label style={{ display: "block", fontSize: "var(--text-sm)", fontWeight: 500, marginBottom: "8px" }}>
                        طريقة التجميع (Aggregation)
                      </label>
                      <select 
                        value={aggregation} 
                        onChange={(e) => setAggregation(e.target.value)}
                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid var(--color-border)", background: "var(--color-bg)", color: "var(--color-fg)" }}
                        disabled={!yColumn}
                      >
                        <option value="none">بدون تجميع (أول 100 صف)</option>
                        <option value="sum">المجموع (Sum)</option>
                        <option value="mean">المتوسط (Mean)</option>
                        <option value="min">الحد الأدنى (Min)</option>
                        <option value="max">الحد الأعلى (Max)</option>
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
                        marginTop: "var(--space-4)"
                      }}
                    >
                      {loading ? <Loader2 size={16} className="animate-spin" /> : <BarChart2 size={16} />}
                      توليد المخطط
                    </button>
                    {error && (
                      <p style={{ color: "#ef4444", fontSize: "var(--text-xs)", marginTop: "8px" }}>{error}</p>
                    )}
                  </div>
                </div>

                {/* Chart Display */}
                <div>
                  {chartData ? (
                    <div style={{ position: "relative" }}>
                      <ChartCard 
                        label={chartData.label} 
                        title={chartData.title}
                        id="custom-chart"
                      >
                        {renderChart()}
                      </ChartCard>
                    </div>
                  ) : (
                    <div style={{ 
                      height: "400px", 
                      border: "1px dashed var(--color-border)", 
                      borderRadius: "8px", 
                      display: "flex", 
                      alignItems: "center", 
                      justifyContent: "center",
                      color: "var(--color-fg-muted)",
                      flexDirection: "column",
                      gap: "16px"
                    }}>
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
