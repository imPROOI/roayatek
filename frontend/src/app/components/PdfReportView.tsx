"use client";

import React from "react";
import type { AnalystReport } from "../utils/reportGenerator";

interface PdfReportViewProps {
  report: AnalystReport;
  chartImages?: {
    area?: string;
    bar?: string;
    pie?: string;
  };
}

/* ── Severity helpers ───────────────────────────────────── */
const severityColors: Record<string, { bg: string; border: string; dot: string; label: string }> = {
  high:   { bg: "#fff5f5", border: "#fca5a5", dot: "#ef4444", label: "مرتفع" },
  medium: { bg: "#fffbeb", border: "#fcd34d", dot: "#f59e0b", label: "متوسط" },
  low:    { bg: "#f0fdf4", border: "#86efac", dot: "#10b981", label: "منخفض" },
};

/* ── Quality Score Color ───────────────────────────────── */
function scoreColor(s: number) {
  if (s >= 85) return "#10b981";
  if (s >= 65) return "#f59e0b";
  return "#ef4444";
}

/* ─────────────────────────────────────────────────────────
   PdfReportView — the visual report rendered to DOM
   then captured by html2canvas
───────────────────────────────────────────────────────── */
export const PdfReportView = React.forwardRef<HTMLDivElement, PdfReportViewProps>(
  ({ report, chartImages }, ref) => {
    const qColor = scoreColor(report.qualityScore);

    return (
      <div
        ref={ref}
        dir="rtl"
        style={{
          width: "794px",           // A4 @ 96dpi
          background: "#ffffff",
          color: "#0a0a0a",
          fontFamily: "'Thmanyah Sans', 'Inter', 'Arial', sans-serif",
          fontSize: "13px",
          lineHeight: "1.7",
          padding: "0",
        }}
      >
        {/* ══ COVER PAGE ══════════════════════════════════════ */}
        <div style={{
          background: "#0a0a0a",
          color: "#ffffff",
          padding: "64px 56px 52px",
          position: "relative",
          overflow: "hidden",
          minHeight: "260px",
        }}>
          {/* Decorative circle */}
          <div style={{
            position: "absolute", top: "-80px", left: "-80px",
            width: "300px", height: "300px",
            borderRadius: "50%",
            border: "1px solid rgba(255,255,255,0.07)",
          }} />
          <div style={{
            position: "absolute", bottom: "-40px", right: "10%",
            width: "180px", height: "180px",
            borderRadius: "50%",
            border: "1px solid rgba(255,255,255,0.05)",
          }} />

          {/* Logo + Tag */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "48px" }}>
            <span style={{ fontFamily: "var(--font-serif)", fontSize: "28px", fontWeight: 700, letterSpacing: "normal" }}>
              رؤيتك
            </span>
            <span style={{
              fontSize: "10px", fontWeight: 600, textTransform: "uppercase",
              letterSpacing: "normal", color: "rgba(255,255,255,0.5)",
              border: "1px solid rgba(255,255,255,0.15)",
              padding: "4px 10px",
            }}>
              تقرير تحليلي احترافي
            </span>
          </div>

          <h1 style={{
            fontFamily: "var(--font-serif)",
            fontSize: "36px",
            fontWeight: 700,
            lineHeight: 1.15,
            letterSpacing: "normal",
            marginBottom: "16px",
            maxWidth: "500px",
          }}>
            {report.filename}
          </h1>

          <div style={{ display: "flex", gap: "32px", color: "rgba(255,255,255,0.55)", fontSize: "12px" }}>
            <span>تاريخ الإصدار: {report.generatedAt}</span>
            <span>·</span>
            <span>{report.rowCount.toLocaleString("ar-SA")} سجل · {report.columnCount} متغير</span>
          </div>
        </div>

        {/* ══ QUALITY BADGE BAR ══════════════════════════════ */}
        <div style={{
          background: "#fafafa",
          borderBottom: "1px solid #e5e5e5",
          padding: "20px 56px",
          display: "flex",
          gap: "40px",
          alignItems: "center",
        }}>
          {/* Quality Score */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{
              width: "52px", height: "52px",
              borderRadius: "50%",
              border: `3px solid ${qColor}`,
              display: "flex", alignItems: "center", justifyContent: "center",
              flexShrink: 0,
            }}>
              <span style={{ fontWeight: 700, fontSize: "15px", color: qColor }}>{report.qualityScore}</span>
            </div>
            <div>
              <div style={{ fontSize: "11px", color: "#737373", textTransform: "uppercase", letterSpacing: "normal", fontWeight: 600 }}>
                جودة البيانات
              </div>
              <div style={{ fontSize: "13px", fontWeight: 600, color: qColor }}>
                {report.qualityScore >= 85 ? "ممتازة" : report.qualityScore >= 65 ? "جيدة" : "تحتاج مراجعة"}
              </div>
            </div>
          </div>

          <div style={{ width: "1px", height: "40px", background: "#e5e5e5" }} />

          {[
            { label: "إجمالي السجلات", value: report.rowCount.toLocaleString("ar-SA") },
            { label: "المتغيرات", value: report.columnCount },
            { label: "القيم المفقودة", value: report.missingValues.toLocaleString("ar-SA") },
            { label: "أعمدة محذوفة", value: report.droppedColumns.length },
          ].map(item => (
            <div key={item.label}>
              <div style={{ fontSize: "10px", color: "#a3a3a3", textTransform: "uppercase", letterSpacing: "normal" }}>{item.label}</div>
              <div style={{ fontSize: "18px", fontWeight: 700, fontFamily: "monospace", color: "#0a0a0a" }}>{item.value}</div>
            </div>
          ))}
        </div>

        {/* ══ BODY ═══════════════════════════════════════════ */}
        <div style={{ padding: "44px 56px", display: "flex", flexDirection: "column", gap: "48px" }}>

          {/* ── 1. Executive Summary ── */}
          <section>
            <SectionTitle number="01" title="الملخص التنفيذي" />
            <div style={{
              borderRight: "3px solid #0a0a0a",
              paddingRight: "20px",
              marginTop: "16px",
            }}>
              <p style={{ fontSize: "14px", lineHeight: "2", color: "#0a0a0a" }}>
                {report.executiveSummary}
              </p>
            </div>
          </section>

          {/* ── 2. KPI Cards ── */}
          {report.kpis.length > 0 && (
            <section>
              <SectionTitle number="02" title="مؤشرات الأداء الرئيسية (KPIs)" />
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, 1fr)",
                gap: "0",
                border: "1px solid #e5e5e5",
                marginTop: "16px",
              }}>
                {report.kpis.map((kpi, i) => (
                  <div key={i} style={{
                    padding: "20px 24px",
                    borderLeft: i % 2 === 0 ? "none" : "1px solid #e5e5e5",
                    borderBottom: i < report.kpis.length - 2 ? "1px solid #e5e5e5" : "none",
                    background: i % 4 === 0 || i % 4 === 3 ? "#fafafa" : "#ffffff",
                  }}>
                    <div style={{ fontSize: "10px", color: "#737373", textTransform: "uppercase", letterSpacing: "normal", fontWeight: 600, marginBottom: "8px" }}>
                      {kpi.title}
                    </div>
                    <div style={{ fontSize: "28px", fontWeight: 700, fontFamily: "monospace", letterSpacing: "normal", marginBottom: "8px" }}>
                      {kpi.value}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{
                        display: "inline-block",
                        width: "6px", height: "6px", borderRadius: "50%",
                        background: kpi.trendUp ? "#10b981" : "#ef4444",
                        flexShrink: 0,
                      }} />
                      <span style={{ fontSize: "12px", color: kpi.trendUp ? "#10b981" : "#ef4444", fontWeight: 500 }}>
                        {kpi.trend}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ── 3. Charts ── */}
          {(chartImages?.area || chartImages?.bar || chartImages?.pie) && (
            <section>
              <SectionTitle number="03" title="الرسوم البيانية" />
              <div style={{ display: "flex", flexDirection: "column", gap: "24px", marginTop: "16px" }}>
                {chartImages?.area && (
                  <div>
                    <div style={{ fontSize: "10px", color: "#737373", fontWeight: 600, letterSpacing: "normal", textTransform: "uppercase", marginBottom: "8px" }}>
                      مخطط الاتجاه الزمني
                    </div>
                    <img src={chartImages.area} alt="area chart" style={{ width: "100%", border: "1px solid #e5e5e5" }} />
                  </div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  {chartImages?.bar && (
                    <div>
                      <div style={{ fontSize: "10px", color: "#737373", fontWeight: 600, letterSpacing: "normal", textTransform: "uppercase", marginBottom: "8px" }}>
                        التوزيع الفئوي
                      </div>
                      <img src={chartImages.bar} alt="bar chart" style={{ width: "100%", border: "1px solid #e5e5e5" }} />
                    </div>
                  )}
                  {chartImages?.pie && (
                    <div>
                      <div style={{ fontSize: "10px", color: "#737373", fontWeight: 600, letterSpacing: "normal", textTransform: "uppercase", marginBottom: "8px" }}>
                        توزيع النسب
                      </div>
                      <img src={chartImages.pie} alt="pie chart" style={{ width: "100%", border: "1px solid #e5e5e5" }} />
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* ── 4. Trends ── */}
          {report.trends.length > 0 && (
            <section>
              <SectionTitle number={chartImages?.area ? "04" : "03"} title="الاتجاهات والأنماط المرصودة" />
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "16px" }}>
                {report.trends.map((trend, i) => (
                  <div key={i} style={{
                    display: "flex",
                    gap: "14px",
                    padding: "12px 16px",
                    background: "#fafafa",
                    borderRight: "2px solid #0a0a0a",
                  }}>
                    <span style={{ fontFamily: "monospace", fontSize: "11px", color: "#a3a3a3", fontWeight: 600, flexShrink: 0, paddingTop: "2px" }}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <p style={{ fontSize: "13px", color: "#0a0a0a", margin: 0 }}>{trend}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ── 5. Concerns ── */}
          <section>
            <SectionTitle
              number={getNextSection(report, chartImages, "concerns")}
              title="المخاوف والتحفظات"
              badge={{ label: `${report.concerns.length} ${report.concerns.length === 1 ? "مخاوف" : "نقطة"}`, color: "#ef4444" }}
            />
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "16px" }}>
              {report.concerns.map((c, i) => {
                const s = severityColors[c.severity];
                return (
                  <div key={i} style={{
                    padding: "16px 20px",
                    background: s.bg,
                    border: `1px solid ${s.border}`,
                    display: "flex",
                    gap: "14px",
                  }}>
                    <div style={{ flexShrink: 0, paddingTop: "3px" }}>
                      <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: s.dot }} />
                    </div>
                    <div>
                      <div style={{ display: "flex", gap: "10px", alignItems: "center", marginBottom: "6px" }}>
                        <span style={{ fontSize: "13px", fontWeight: 700 }}>{c.title}</span>
                        <span style={{
                          fontSize: "9px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "normal",
                          color: s.dot, border: `1px solid ${s.dot}`, padding: "1px 6px",
                        }}>
                          {s.label}
                        </span>
                      </div>
                      <p style={{ fontSize: "12px", color: "#404040", margin: 0, lineHeight: "1.7" }}>{c.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ── 6. Recommendations ── */}
          <section>
            <SectionTitle
              number={getNextSection(report, chartImages, "recommendations")}
              title="التوصيات والخطوات التالية"
            />
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "16px" }}>
              {report.recommendations.map((r, i) => (
                <div key={i} style={{
                  display: "flex",
                  gap: "16px",
                  padding: "16px 20px",
                  border: "1px solid #e5e5e5",
                  background: "#ffffff",
                }}>
                  <div style={{
                    width: "28px", height: "28px", flexShrink: 0,
                    background: "#0a0a0a", color: "#ffffff",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontFamily: "monospace", fontSize: "12px", fontWeight: 700,
                  }}>
                    {String(r.priority).padStart(2, "0")}
                  </div>
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "6px" }}>{r.title}</div>
                    <p style={{ fontSize: "12px", color: "#525252", margin: 0, lineHeight: "1.7" }}>{r.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ── 7. Recommended KPIs ── */}
          {report.recommendedKpis.length > 0 && (
            <section>
              <SectionTitle
                number={getNextSection(report, chartImages, "recKpis")}
                title="مؤشرات الأداء المقترح مراقبتها"
              />
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, 1fr)",
                gap: "8px",
                marginTop: "16px",
              }}>
                {report.recommendedKpis.map((kpi, i) => (
                  <div key={i} style={{
                    display: "flex",
                    gap: "10px",
                    padding: "10px 14px",
                    border: "1px solid #e5e5e5",
                    alignItems: "center",
                  }}>
                    <span style={{ fontFamily: "monospace", fontSize: "10px", color: "#a3a3a3" }}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span style={{ fontSize: "12px", color: "#0a0a0a" }}>{kpi}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

        </div>

        {/* ══ FOOTER ═════════════════════════════════════════ */}
        <div style={{
          borderTop: "1px solid #e5e5e5",
          padding: "20px 56px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          background: "#fafafa",
          fontSize: "11px",
          color: "#a3a3a3",
        }}>
          <div>
            صُدِر بواسطة منصة <strong style={{ color: "#0a0a0a" }}>رؤيتك</strong> للتحليل بالذكاء الاصطناعي
          </div>
          <div style={{ fontFamily: "monospace" }}>
            {report.generatedAt}
          </div>
        </div>
      </div>
    );
  }
);

PdfReportView.displayName = "PdfReportView";

/* ── Helper: Section Title ─────────────────────────────── */
function SectionTitle({
  number, title, badge,
}: {
  number: string;
  title: string;
  badge?: { label: string; color: string };
}) {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      gap: "12px",
      borderBottom: "1px solid #e5e5e5",
      paddingBottom: "10px",
    }}>
      <span style={{
        fontFamily: "monospace",
        fontSize: "10px",
        color: "#a3a3a3",
        fontWeight: 600,
        letterSpacing: "0.05em",
        flexShrink: 0,
      }}>
        {number}
      </span>
      <h2 style={{
        fontFamily: "var(--font-serif)",
        fontSize: "16px",
        fontWeight: 700,
        letterSpacing: "normal",
        margin: 0,
        flex: 1,
      }}>
        {title}
      </h2>
      {badge && (
        <span style={{
          fontSize: "10px", fontWeight: 600,
          color: badge.color, border: `1px solid ${badge.color}`,
          padding: "2px 8px", flexShrink: 0,
        }}>
          {badge.label}
        </span>
      )}
    </div>
  );
}

/* ── Helper: compute section number ───────────────────────
   Sections shift depending on what data is available
──────────────────────────────────────────────────────── */
function getNextSection(
  report: AnalystReport,
  chartImages: PdfReportViewProps["chartImages"],
  section: "concerns" | "recommendations" | "recKpis"
): string {
  let n = 2; // starts after Executive Summary (01)
  if (report.kpis.length > 0) n++;
  if (chartImages?.area || chartImages?.bar || chartImages?.pie) n++;
  if (report.trends.length > 0) n++;
  if (section === "concerns") return String(n).padStart(2, "0");
  n++;
  if (section === "recommendations") return String(n).padStart(2, "0");
  n++;
  return String(n).padStart(2, "0");
}
