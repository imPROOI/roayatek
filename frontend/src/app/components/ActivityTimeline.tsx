"use client";

import { Upload, Sparkles, BarChart3, CheckCircle2, Wand2 } from "lucide-react";

interface TimelineStep {
  icon: React.ReactNode;
  label: string;
  time: string;
  active: boolean;
}

interface ActivityTimelineProps {
  steps?: TimelineStep[];
}

const FALLBACK_STEPS: TimelineStep[] = [
  { icon: <Upload size={14} />, label: "رفع الملف", time: "الآن", active: true },
  { icon: <Wand2 size={14} />, label: "تنظيف البيانات", time: "قبل ثوانٍ", active: true },
  { icon: <Sparkles size={14} />, label: "تحليل الذكاء الاصطناعي", time: "قبل ثوانٍ", active: true },
  { icon: <BarChart3 size={14} />, label: "إنشاء الرسوم البيانية", time: "قبل ثوانٍ", active: true },
  { icon: <CheckCircle2 size={14} />, label: "لوحة القيادة جاهزة", time: "الآن", active: true },
];

export function ActivityTimeline({ steps }: ActivityTimelineProps) {
  const timelineSteps = steps ?? FALLBACK_STEPS;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      {/* Header */}
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
        <span
          style={{
            fontSize: "var(--text-2xs)",
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0.12em",
            color: "var(--color-fg-muted)",
          }}
        >
          مسار التحليل
        </span>
        <h3
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "var(--text-xl)",
            fontWeight: 700,
            lineHeight: 1.1,
            color: "var(--color-fg)",
          }}
        >
          النشاط الزمني
        </h3>
      </div>

      {/* Timeline */}
      <div style={{ display: "flex", alignItems: "center", gap: "0", overflow: "hidden" }}>
        {timelineSteps.map((step, idx) => (
          <div
            key={idx}
            style={{
              display: "flex",
              alignItems: "center",
              flex: 1,
            }}
          >
            {/* Step */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "var(--space-2)",
                flex: "0 0 auto",
              }}
            >
              <div
                style={{
                  width: "32px",
                  height: "32px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: step.active ? "var(--color-fg)" : "var(--color-surface)",
                  color: step.active ? "var(--color-bg)" : "var(--color-fg-muted)",
                  border: step.active ? "none" : "1px solid var(--color-border)",
                  transition: "all 0.3s var(--ease)",
                }}
              >
                {step.icon}
              </div>
              <span
                style={{
                  fontSize: "var(--text-2xs)",
                  fontWeight: step.active ? 600 : 400,
                  color: step.active ? "var(--color-fg)" : "var(--color-fg-muted)",
                  textAlign: "center",
                  whiteSpace: "nowrap",
                }}
              >
                {step.label}
              </span>
              <span style={{ fontSize: "9px", color: "var(--color-fg-muted)" }}>{step.time}</span>
            </div>

            {/* Connector line */}
            {idx < timelineSteps.length - 1 && (
              <div
                style={{
                  flex: 1,
                  height: "1px",
                  background: step.active ? "var(--color-fg)" : "var(--color-border)",
                  marginBottom: "36px",
                  minWidth: "20px",
                }}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
