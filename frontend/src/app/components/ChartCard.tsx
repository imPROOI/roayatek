"use client";

import React from "react";

interface ChartCardProps {
  label?: string;        // e.g. "REVENUE · 7 MONTHS"
  title: string;
  description?: string;
  badge?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
  id?: string;
}

export function ChartCard({ label, title, description, badge, children, style, className, id }: ChartCardProps) {
  return (
    <div
      id={id}
      className={className}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-5)",
        ...style,
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-2)", flexWrap: "wrap" }}>
          {label && (
            <span
              style={{
                fontSize: "var(--text-2xs)",
                fontWeight: 600,
                letterSpacing: "normal",
                color: "var(--color-fg-muted)",
              }}
            >
              {label}
            </span>
          )}
          {badge && (
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "var(--text-2xs)",
                fontWeight: 600,
                padding: "2px 8px",
                border: "1px solid var(--color-border)",
                background: "var(--color-surface)",
                color: "var(--color-fg)",
              }}
            >
              {badge}
            </span>
          )}
        </div>
        <h3
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "var(--text-xl)",
            fontWeight: 700,
            lineHeight: 1.2,
            letterSpacing: "normal",
            color: "var(--color-fg)",
          }}
        >
          {title}
        </h3>
        {description && (
          <p
            style={{
              fontSize: "var(--text-xs)",
              lineHeight: 1.6,
              color: "var(--color-fg-muted)",
              margin: 0,
            }}
          >
            {description}
          </p>
        )}
      </div>

      {/* Content */}
      <div style={{ flex: 1 }}>{children}</div>
    </div>
  );
}
