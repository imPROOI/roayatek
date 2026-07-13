"use client";

import { Zap, TrendingUp, AlertTriangle, Info } from "lucide-react";

interface InsightPanelProps {
  insights: string;
  kpis?: string[];
  trends?: string[];
  confidence?: number;
}

export function InsightPanel({ insights, kpis = [], trends = [], confidence = 87 }: InsightPanelProps) {
  const confidenceColor = confidence >= 80 ? "#10b981" : confidence >= 60 ? "#f59e0b" : "#ef4444";

  return (
    <div
      style={{
        borderRight: "2px solid var(--color-fg)",
        paddingRight: "var(--space-8)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-8)",
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
          <Zap size={14} strokeWidth={2.5} />
          <span
            style={{
              fontSize: "var(--text-2xs)",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.12em",
              color: "var(--color-fg-muted)",
            }}
          >
            تحليلات الذكاء الاصطناعي
          </span>
        </div>
        {/* Confidence Badge */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--space-2)",
            padding: "2px var(--space-3)",
            border: `1px solid ${confidenceColor}`,
          }}
        >
          <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: confidenceColor }} />
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: "var(--text-2xs)",
              fontWeight: 600,
              color: confidenceColor,
            }}
          >
            ثقة {confidence}%
          </span>
        </div>
      </div>

      {/* Summary */}
      <p
        style={{
          fontSize: "var(--text-sm)",
          lineHeight: 1.8,
          color: "var(--color-fg)",
          maxWidth: "70ch",
        }}
      >
        {insights}
      </p>

      {/* KPIs + Trends */}
      {(kpis.length > 0 || trends.length > 0) && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "var(--space-8)",
          }}
        >
          {kpis.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                <Info size={12} style={{ color: "#3b82f6" }} />
                <span
                  style={{
                    fontSize: "var(--text-2xs)",
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: "0.12em",
                    color: "var(--color-fg-muted)",
                  }}
                >
                  مؤشرات أداء مقترحة
                </span>
              </div>
              <ul
                style={{
                  listStyle: "none",
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--space-2)",
                }}
              >
                {kpis.map((kpi, i) => (
                  <li
                    key={i}
                    style={{
                      fontSize: "var(--text-sm)",
                      color: "var(--color-fg)",
                      display: "flex",
                      gap: "var(--space-3)",
                      alignItems: "flex-start",
                    }}
                  >
                    <span style={{ color: "#3b82f6", flexShrink: 0 }}>—</span>
                    {kpi}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {trends.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                <TrendingUp size={12} style={{ color: "#10b981" }} />
                <span
                  style={{
                    fontSize: "var(--text-2xs)",
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: "0.12em",
                    color: "var(--color-fg-muted)",
                  }}
                >
                  اتجاهات متوقعة
                </span>
              </div>
              <ul
                style={{
                  listStyle: "none",
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--space-2)",
                }}
              >
                {trends.map((trend, i) => (
                  <li
                    key={i}
                    style={{
                      fontSize: "var(--text-sm)",
                      color: "var(--color-fg)",
                      display: "flex",
                      gap: "var(--space-3)",
                      alignItems: "flex-start",
                    }}
                  >
                    <span style={{ color: "#10b981", flexShrink: 0 }}>—</span>
                    {trend}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
