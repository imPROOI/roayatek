"use client";

import { CheckCircle2, Clock, Database, Columns3, Activity } from "lucide-react";

interface StatusStripProps {
  qualityScore?: number;
  rows?: number;
  columns?: number;
  lastUpdated?: string;
  isComplete?: boolean;
}

export function StatusStrip({
  qualityScore = 92,
  rows = 0,
  columns = 0,
  lastUpdated,
  isComplete = true,
}: StatusStripProps) {
  const qualityColor =
    qualityScore >= 80 ? "#10b981" : qualityScore >= 60 ? "#f59e0b" : "#ef4444";

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "var(--space-8)",
        padding: "var(--space-4) var(--space-6)",
        background: "var(--color-surface)",
        borderBottom: "1px solid var(--color-border)",
        flexWrap: "wrap",
      }}
    >
      {/* Quality Score */}
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
        <Activity size={14} style={{ color: qualityColor }} />
        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          <span
            style={{
              fontSize: "var(--text-2xs)",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.1em",
              color: "var(--color-fg-muted)",
            }}
          >
            جودة البيانات
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            <div
              style={{
                width: "80px",
                height: "4px",
                background: "var(--color-border)",
                borderRadius: "2px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${qualityScore}%`,
                  height: "100%",
                  background: qualityColor,
                  borderRadius: "2px",
                  transition: "width 1s var(--ease)",
                }}
              />
            </div>
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "var(--text-xs)",
                fontWeight: 600,
                color: qualityColor,
              }}
            >
              {qualityScore}%
            </span>
          </div>
        </div>
      </div>

      {/* Divider */}
      <div style={{ width: "1px", height: "28px", background: "var(--color-border)" }} />

      {/* Rows */}
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
        <Database size={13} style={{ color: "var(--color-fg-muted)" }} />
        <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-xs)", fontWeight: 600 }}>
          {rows.toLocaleString("ar-SA")}
        </span>
        <span style={{ fontSize: "var(--text-2xs)", color: "var(--color-fg-muted)" }}>صف</span>
      </div>

      {/* Columns */}
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
        <Columns3 size={13} style={{ color: "var(--color-fg-muted)" }} />
        <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-xs)", fontWeight: 600 }}>
          {columns}
        </span>
        <span style={{ fontSize: "var(--text-2xs)", color: "var(--color-fg-muted)" }}>عمود</span>
      </div>

      {/* Divider */}
      <div style={{ width: "1px", height: "28px", background: "var(--color-border)" }} />

      {/* Status */}
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginRight: "auto" }}>
        {isComplete ? (
          <>
            <CheckCircle2 size={13} style={{ color: "#10b981" }} />
            <span style={{ fontSize: "var(--text-xs)", color: "#10b981", fontWeight: 600 }}>
              التحليل مكتمل
            </span>
          </>
        ) : (
          <>
            <Clock size={13} style={{ color: "#f59e0b" }} />
            <span style={{ fontSize: "var(--text-xs)", color: "#f59e0b", fontWeight: 600 }}>
              جاري التحليل...
            </span>
          </>
        )}
      </div>

      {/* Last updated */}
      {lastUpdated && (
        <span style={{ fontSize: "var(--text-2xs)", color: "var(--color-fg-muted)" }}>
          آخر تحديث: {lastUpdated}
        </span>
      )}
    </div>
  );
}
