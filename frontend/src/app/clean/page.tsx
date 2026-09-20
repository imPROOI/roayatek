"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Loader2,
  Sparkles,
  Trash2,
  Pencil,
  Check,
  X,
  AlertTriangle,
} from "lucide-react";
import { Sidebar } from "../components/Sidebar";
import { TopBar } from "../components/TopBar";

interface ColumnAnalysis {
  name: string;
  dtype: string;
  type_category: "numeric" | "text" | "date";
  total_rows: number;
  missing_count: number;
  missing_pct: number;
  unique_count: number;
  suggested_strategy: string;
  sample_values: string[];
}

interface AnalysisData {
  filename: string;
  total_rows: number;
  total_columns: number;
  duplicate_rows: number;
  columns: ColumnAnalysis[];
}

const STRATEGY_OPTIONS: Record<string, { label: string; available_for: string[] }> = {
  none: { label: "بدون تعبئة", available_for: ["numeric", "text", "date"] },
  mean: { label: "المتوسط (Mean)", available_for: ["numeric"] },
  median: { label: "الوسيط (Median)", available_for: ["numeric"] },
  mode: { label: "الأكثر تكراراً (Mode)", available_for: ["numeric", "text"] },
  drop_rows: { label: "حذف الصفوف الفارغة", available_for: ["numeric", "text", "date"] },
  drop_column: { label: "حذف العمود بالكامل", available_for: ["numeric", "text", "date"] },
};

export default function CleanPage() {
  const [analysis, setAnalysis] = useState<AnalysisData | null>(null);
  const [fileId, setFileId] = useState<number | null>(null);
  const [strategies, setStrategies] = useState<Record<string, string>>({});
  const [renames, setRenames] = useState<Record<string, string>>({});
  const [editingCol, setEditingCol] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [isCleaning, setIsCleaning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const savedAnalysis = localStorage.getItem("pendingAnalysis");
    const savedFileId = localStorage.getItem("pendingFileId");
    if (savedAnalysis && savedFileId) {
      try {
        const parsed = JSON.parse(savedAnalysis);
        setAnalysis(parsed);
        setFileId(Number(savedFileId));
        // Initialize strategies with suggested values
        const initialStrategies: Record<string, string> = {};
        parsed.columns.forEach((col: ColumnAnalysis) => {
          initialStrategies[col.name] = col.suggested_strategy;
        });
        setStrategies(initialStrategies);
      } catch { /* ignore */ }
    } else {
      router.push("/");
    }
  }, [router]);

  const handleStrategyChange = (colName: string, strategy: string) => {
    setStrategies((prev) => ({ ...prev, [colName]: strategy }));
  };

  const startRename = (colName: string) => {
    setEditingCol(colName);
    setEditValue(renames[colName] || colName);
  };

  const confirmRename = (originalName: string) => {
    if (editValue.trim() && editValue.trim() !== originalName) {
      setRenames((prev) => ({ ...prev, [originalName]: editValue.trim() }));
    } else {
      setRenames((prev) => {
        const copy = { ...prev };
        delete copy[originalName];
        return copy;
      });
    }
    setEditingCol(null);
  };

  const handleClean = async () => {
    if (!fileId) return;
    setIsCleaning(true);
    setError(null);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const apiKey = localStorage.getItem("userApiKey") || "";
      const aiProvider = localStorage.getItem("aiProvider") || "gemini";
      const token = localStorage.getItem("token");
      const fileToken = localStorage.getItem("fileToken");

      const response = await fetch(`${apiUrl}/clean`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": apiKey,
          "X-AI-Provider": aiProvider,
          ...(token ? { "Authorization": `Bearer ${token}` } : {}),
          ...(fileToken ? { "X-File-Token": fileToken } : {}),
        },
        body: JSON.stringify({
          file_id: fileId,
          strategies,
          column_renames: Object.keys(renames).length > 0 ? renames : null,
          api_key: apiKey,
          ai_provider: aiProvider,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.file_token) localStorage.setItem("fileToken", data.file_token);
        localStorage.setItem("dataSummary", JSON.stringify(data.summary));
        if (data.ai_insights) localStorage.setItem("aiInsights", JSON.stringify(data.ai_insights));
        if (data.chart_data) localStorage.setItem("chartData", JSON.stringify(data.chart_data));
        if (data.file_id) localStorage.setItem("fileId", String(data.file_id));
        // Clean up pending data
        localStorage.removeItem("pendingAnalysis");
        localStorage.removeItem("pendingFileId");
        router.push("/dashboard");
      } else {
        const errData = await response.json().catch(() => null);
        setError(errData?.detail || "فشل التنظيف. تأكد من عمل الخادم.");
      }
    } catch {
      setError("خطأ في الاتصال بالخادم.");
    } finally {
      setIsCleaning(false);
    }
  };

  const handleAutoClean = () => {
    if (!analysis) return;
    const auto: Record<string, string> = {};
    analysis.columns.forEach((col) => {
      auto[col.name] = col.suggested_strategy;
    });
    setStrategies(auto);
  };

  if (!analysis) {
    return (
      <div style={{ display: "flex", height: "100vh", background: "var(--color-bg)", alignItems: "center", justifyContent: "center" }}>
        <Loader2 size={24} className="animate-spin" style={{ color: "var(--color-fg-muted)" }} />
      </div>
    );
  }

  const columnsWithMissing = analysis.columns.filter((c) => c.missing_count > 0);

  return (
    <div style={{ display: "flex", height: "100vh", background: "var(--color-bg)", overflow: "hidden" }}>
      <Sidebar />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <TopBar />
        <main
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "var(--space-8)",
          }}
        >
          <div
            style={{
              maxWidth: "1000px",
              margin: "0 auto",
              display: "flex",
              flexDirection: "column",
              gap: "var(--space-8)",
            }}
          >
            {/* Header */}
            <div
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
                    lineHeight: 1.2,
                    marginBottom: "var(--space-2)",
                  }}
                >
                  مراجعة وتخصيص التنظيف
                </h1>
                <p style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)" }}>
                  راجع أعمدة ملفك «{analysis.filename}» واختر كيف تريد معالجة القيم المفقودة لكل عمود.
                </p>
              </div>
              <div style={{ display: "flex", gap: "var(--space-3)" }}>
                <button
                  onClick={handleAutoClean}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "6px 14px",
                    background: "transparent",
                    color: "var(--color-fg)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "2px",
                    cursor: "pointer",
                    fontSize: "var(--text-xs)",
                    fontWeight: 600,
                    fontFamily: "var(--font-sans)",
                  }}
                >
                  <Sparkles size={13} />
                  تلقائي
                </button>
                <button
                  onClick={() => router.push("/")}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "6px 14px",
                    background: "transparent",
                    color: "var(--color-fg-muted)",
                    border: "none",
                    cursor: "pointer",
                    fontSize: "var(--text-xs)",
                    fontWeight: 600,
                    fontFamily: "var(--font-sans)",
                  }}
                >
                  <ArrowLeft size={13} />
                  رجوع
                </button>
              </div>
            </div>

            {/* Summary Strip */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, 1fr)",
                gap: "0",
                border: "1px solid var(--color-border)",
                background: "var(--color-surface)",
              }}
            >
              {[
                { label: "الصفوف", value: analysis.total_rows.toLocaleString() },
                { label: "الأعمدة", value: String(analysis.total_columns) },
                { label: "تكرارات", value: String(analysis.duplicate_rows) },
                { label: "أعمدة بقيم مفقودة", value: String(columnsWithMissing.length) },
              ].map((item, i) => (
                <div
                  key={item.label}
                  style={{
                    padding: "var(--space-4)",
                    borderRight: i < 3 ? "1px solid var(--color-border)" : "none",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "var(--text-lg)",
                      fontWeight: 700,
                    }}
                  >
                    {item.value}
                  </div>
                  <div
                    style={{
                      fontSize: "var(--text-2xs)",
                      color: "var(--color-fg-muted)",
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: "0.08em",
                      marginTop: "2px",
                    }}
                  >
                    {item.label}
                  </div>
                </div>
              ))}
            </div>

            {/* Columns Table */}
            <div
              style={{
                border: "1px solid var(--color-border)",
                overflow: "hidden",
              }}
            >
              {/* Table Header */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "2fr 1fr 1fr 1fr 2fr",
                  gap: "0",
                  padding: "10px var(--space-4)",
                  background: "var(--color-surface)",
                  borderBottom: "1px solid var(--color-border)",
                  fontSize: "var(--text-2xs)",
                  fontWeight: 700,
                  color: "var(--color-fg-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                }}
              >
                <span>اسم العمود</span>
                <span>النوع</span>
                <span>القيم المفقودة</span>
                <span>القيم الفريدة</span>
                <span>استراتيجية التعبئة</span>
              </div>

              {/* Table Rows */}
              {analysis.columns.map((col) => {
                const isEditing = editingCol === col.name;
                const displayName = renames[col.name] || col.name;
                const hasMissing = col.missing_count > 0;
                const availableStrategies = Object.entries(STRATEGY_OPTIONS).filter(
                  ([, opt]) => opt.available_for.includes(col.type_category)
                );

                return (
                  <div
                    key={col.name}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "2fr 1fr 1fr 1fr 2fr",
                      gap: "0",
                      padding: "10px var(--space-4)",
                      borderBottom: "1px solid var(--color-border)",
                      alignItems: "center",
                      fontSize: "var(--text-sm)",
                      background: strategies[col.name] === "drop_column" ? "rgba(239,68,68,0.04)" : "transparent",
                      transition: "background 0.15s ease",
                    }}
                  >
                    {/* Column Name (editable) */}
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      {isEditing ? (
                        <>
                          <input
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") confirmRename(col.name);
                              if (e.key === "Escape") setEditingCol(null);
                            }}
                            autoFocus
                            style={{
                              background: "transparent",
                              border: "none",
                              borderBottom: "1.5px solid var(--color-fg)",
                              padding: "2px 0",
                              fontSize: "var(--text-sm)",
                              fontWeight: 600,
                              color: "var(--color-fg)",
                              outline: "none",
                              fontFamily: "var(--font-mono)",
                              width: "100%",
                              maxWidth: "180px",
                            }}
                          />
                          <button onClick={() => confirmRename(col.name)} style={{ background: "none", border: "none", cursor: "pointer", color: "#10b981", padding: "2px" }}>
                            <Check size={14} />
                          </button>
                          <button onClick={() => setEditingCol(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--color-fg-muted)", padding: "2px" }}>
                            <X size={14} />
                          </button>
                        </>
                      ) : (
                        <>
                          <span
                            style={{
                              fontFamily: "var(--font-mono)",
                              fontWeight: 600,
                              textDecoration: strategies[col.name] === "drop_column" ? "line-through" : "none",
                              color: strategies[col.name] === "drop_column" ? "var(--color-fg-muted)" : "var(--color-fg)",
                            }}
                          >
                            {displayName}
                          </span>
                          {renames[col.name] && (
                            <span style={{ fontSize: "var(--text-2xs)", color: "var(--color-fg-muted)" }}>
                              ← {col.name}
                            </span>
                          )}
                          <button
                            onClick={() => startRename(col.name)}
                            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--color-fg-muted)", padding: "2px", opacity: 0.5, transition: "opacity 0.15s" }}
                            onMouseEnter={(e) => (e.currentTarget.style.opacity = "1")}
                            onMouseLeave={(e) => (e.currentTarget.style.opacity = "0.5")}
                          >
                            <Pencil size={12} />
                          </button>
                        </>
                      )}
                    </div>

                    {/* Type */}
                    <span
                      style={{
                        fontSize: "var(--text-xs)",
                        fontFamily: "var(--font-mono)",
                        color: "var(--color-fg-muted)",
                        background: "var(--color-surface)",
                        padding: "2px 8px",
                        border: "1px solid var(--color-border)",
                        display: "inline-block",
                        width: "fit-content",
                      }}
                    >
                      {col.type_category === "numeric" ? "رقمي" : col.type_category === "date" ? "تاريخ" : "نص"}
                    </span>

                    {/* Missing Values */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                        {hasMissing && <AlertTriangle size={11} style={{ color: "#f59e0b" }} />}
                        <span
                          style={{
                            fontFamily: "var(--font-mono)",
                            fontWeight: hasMissing ? 700 : 400,
                            color: hasMissing ? "#f59e0b" : "var(--color-fg-muted)",
                            fontSize: "var(--text-xs)",
                          }}
                        >
                          {col.missing_count.toLocaleString()} ({col.missing_pct}%)
                        </span>
                      </div>
                      {/* Mini progress bar */}
                      <div style={{ height: "3px", background: "var(--color-border)", width: "80px" }}>
                        <div
                          style={{
                            height: "100%",
                            width: `${Math.min(col.missing_pct, 100)}%`,
                            background: col.missing_pct > 50 ? "#ef4444" : col.missing_pct > 20 ? "#f59e0b" : "#10b981",
                            transition: "width 0.3s ease",
                          }}
                        />
                      </div>
                    </div>

                    {/* Unique Count */}
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-xs)", color: "var(--color-fg-muted)" }}>
                      {col.unique_count.toLocaleString()}
                    </span>

                    {/* Strategy Selector */}
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <select
                        value={strategies[col.name] || "none"}
                        onChange={(e) => handleStrategyChange(col.name, e.target.value)}
                        style={{
                          background: "var(--color-bg)",
                          border: "1px solid var(--color-border)",
                          padding: "4px 8px",
                          fontSize: "var(--text-xs)",
                          color: "var(--color-fg)",
                          fontFamily: "var(--font-sans)",
                          cursor: "pointer",
                          outline: "none",
                          borderRadius: "2px",
                          width: "100%",
                          maxWidth: "200px",
                        }}
                      >
                        {availableStrategies.map(([key, opt]) => (
                          <option key={key} value={key}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      {strategies[col.name] === "drop_column" && (
                        <Trash2 size={13} style={{ color: "#ef4444", flexShrink: 0 }} />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Error */}
            {error && (
              <p style={{ fontSize: "var(--text-sm)", color: "#ef4444", fontWeight: 600 }}>
                ⚠️ {error}
              </p>
            )}

            {/* Action Button */}
            <div style={{ display: "flex", justifyContent: "center", paddingBottom: "var(--space-16)" }}>
              <button
                onClick={handleClean}
                disabled={isCleaning}
                className="btn-press"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "12px 40px",
                  background: "var(--color-fg)",
                  color: "var(--color-bg)",
                  fontFamily: "var(--font-sans)",
                  fontSize: "var(--text-sm)",
                  fontWeight: 700,
                  border: "none",
                  borderRadius: "2px",
                  cursor: isCleaning ? "not-allowed" : "pointer",
                  opacity: isCleaning ? 0.7 : 1,
                  transition: "opacity 0.2s ease",
                }}
              >
                {isCleaning ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                {isCleaning ? "جاري التنظيف والتحليل…" : "تطبيق التنظيف والانتقال للداشبورد"}
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
