"use client";

import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import { SparkLine } from "./SparkLine";

interface KpiCardProps {
  title: string;
  value: string;
  trend: string;
  trendUp?: boolean;
  subtitle?: string;
  sparkData?: number[];
}

export function KpiCard({ title, value, trend, trendUp = true, subtitle, sparkData }: KpiCardProps) {
  return (
    <div
      style={{
        padding: "var(--space-6)",
        borderBottom: "1px solid var(--color-border)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-4)",
        transition: "border-bottom-color var(--duration-base) var(--ease), background var(--duration-slow) var(--ease)",
        cursor: "default",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.borderBottomColor = "var(--color-fg)";
        (e.currentTarget as HTMLElement).style.background = "var(--color-surface)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.borderBottomColor = "var(--color-border)";
        (e.currentTarget as HTMLElement).style.background = "transparent";
      }}
    >
      {/* Label */}
      <span
        style={{
          fontSize: "var(--text-2xs)",
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: "0.12em",
          color: "var(--color-fg-muted)",
        }}
      >
        {title}
      </span>

      {/* Value + Sparkline row */}
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <p
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "clamp(2rem, 4vw, 2.75rem)",
            fontWeight: 700,
            lineHeight: 1,
            color: "var(--color-fg)",
            letterSpacing: "-0.02em",
          }}
        >
          {value}
        </p>
        {sparkData && sparkData.length >= 2 && (
          <SparkLine data={sparkData} color={trendUp ? "var(--color-fg)" : "#ef4444"} width={72} height={24} />
        )}
      </div>

      {/* Trend */}
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-1)" }}>
        {trendUp ? (
          <ArrowUpRight size={13} strokeWidth={2.5} />
        ) : (
          <ArrowDownRight size={13} strokeWidth={2.5} style={{ color: "#ef4444" }} />
        )}
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "var(--text-xs)",
            fontWeight: 500,
            color: trendUp ? "var(--color-fg)" : "#ef4444",
          }}
        >
          {trend}
        </span>
        {subtitle && (
          <span
            style={{
              fontSize: "var(--text-xs)",
              color: "var(--color-fg-muted)",
              marginLeft: "var(--space-1)",
            }}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
