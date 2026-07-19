"use client";

import React from "react";

interface ChartCardProps {
  label?: string;        // e.g. "REVENUE · 7 MONTHS"
  title: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
  id?: string;
}

export function ChartCard({ label, title, children, style, className, id }: ChartCardProps) {
  return (
    <div
      id={id}
      className={className}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-6)",
        ...style,
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
        {label && (
          <span
            style={{
              fontSize: "var(--text-2xs)",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.12em",
              color: "var(--color-fg-muted)",
            }}
          >
            {label}
          </span>
        )}
        <h3
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "var(--text-xl)",
            fontWeight: 700,
            lineHeight: 1.1,
            color: "var(--color-fg)",
          }}
        >
          {title}
        </h3>
      </div>

      {/* Content */}
      <div style={{ flex: 1 }}>{children}</div>
    </div>
  );
}
