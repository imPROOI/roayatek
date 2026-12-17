"use client";

import { useState, useRef, useCallback } from "react";
import { FileDown, X, Loader2, Eye, CheckCircle } from "lucide-react";
import type { AnalystReport, AllChartsData } from "../utils/reportGenerator";
import { PdfReportView } from "./PdfReportView";
import { exportToPdf, captureCharts, type ChartImages } from "../utils/exportPdf";

interface ExportPdfButtonProps {
  report: AnalystReport;
  chartData?: AllChartsData | null;
}

type ExportState = "idle" | "capturing" | "rendering" | "saving" | "done" | "error";

const STATE_LABELS: Record<ExportState, string> = {
  idle:      "تصدير PDF",
  capturing: "التقاط المخططات…",
  rendering: "إنشاء التقرير…",
  saving:    "حفظ الملف…",
  done:      "تم التصدير!",
  error:     "حدث خطأ",
};

export function ExportPdfButton({ report, chartData }: ExportPdfButtonProps) {
  const [state, setState] = useState<ExportState>("idle");
  const [progress, setProgress] = useState(0);
  const [showPreview, setShowPreview] = useState(false);
  const [chartImages, setChartImages] = useState<ChartImages>({});
  const reportRef = useRef<HTMLDivElement>(null);

  /* ── Capture charts first, then export ─────────────────── */
  const handleExport = useCallback(async () => {
    try {
      setState("capturing");
      setProgress(10);

      // Capture live recharts elements from the page
      const charts = await captureCharts();
      setChartImages(charts);
      setProgress(30);

      setState("rendering");
      // Small wait so React re-renders the report with chart images
      await new Promise(r => setTimeout(r, 400));
      setProgress(40);

      setState("saving");
      await exportToPdf("pdf-report-container", report.filename, (pct) => {
        setProgress(40 + Math.round(pct * 0.55));
      });

      setState("done");
      setProgress(100);

      // Reset after 2.5s
      setTimeout(() => { setState("idle"); setProgress(0); }, 2500);
    } catch (err) {
      console.error("PDF export failed:", err);
      setState("error");
      setTimeout(() => { setState("idle"); setProgress(0); }, 3000);
    }
  }, [report.filename]);

  const isWorking = state !== "idle" && state !== "done" && state !== "error";

  return (
    <>
      {/* ── Action buttons row ── */}
      <div style={{ display: "flex", gap: "var(--space-3)", alignItems: "center" }}>
        {/* Preview button */}
        <button
          onClick={() => setShowPreview(true)}
          title="معاينة التقرير"
          className="btn-press"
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
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            transition: "border-color var(--duration-base) var(--ease), background var(--duration-base) var(--ease)",
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLElement).style.borderColor = "var(--color-fg)";
            (e.currentTarget as HTMLElement).style.background = "var(--color-surface)";
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLElement).style.borderColor = "var(--color-border)";
            (e.currentTarget as HTMLElement).style.background = "transparent";
          }}
        >
          <Eye size={13} />
          معاينة
        </button>

        {/* Export button */}
        <button
          onClick={handleExport}
          disabled={isWorking}
          className="btn-press"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "6px 14px",
            background: state === "done" ? "#10b981" : state === "error" ? "#ef4444" : "var(--color-fg)",
            color: "var(--color-bg)",
            border: "none",
            borderRadius: "2px",
            cursor: isWorking ? "not-allowed" : "pointer",
            fontSize: "var(--text-xs)",
            fontWeight: 600,
            fontFamily: "var(--font-sans)",
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            opacity: isWorking ? 0.8 : 1,
            transition: "background var(--duration-slow) var(--ease)",
            position: "relative",
            overflow: "hidden",
            minWidth: "130px",
            justifyContent: "center",
          }}
          onMouseEnter={e => {
            if (!isWorking && state === "idle")
              (e.currentTarget as HTMLElement).style.background = "#262626";
          }}
          onMouseLeave={e => {
            if (!isWorking && state === "idle")
              (e.currentTarget as HTMLElement).style.background = "var(--color-fg)";
          }}
        >
          {/* Progress bar */}
          {isWorking && (
            <span style={{
              position: "absolute",
              bottom: 0, right: 0,
              height: "2px",
              background: "rgba(255,255,255,0.5)",
              width: `${progress}%`,
              transition: "width 0.3s ease",
            }} />
          )}

          {state === "done"    && <CheckCircle size={13} />}
          {state === "error"   && <X size={13} />}
          {isWorking           && <Loader2 size={13} className="animate-spin" />}
          {state === "idle"    && <FileDown size={13} />}

          {STATE_LABELS[state]}
        </button>
      </div>

      {/* ── Hidden report element (rendered off-screen) ── */}
      <div
        style={{
          position: "fixed",
          top: "-9999px",
          right: "-9999px",
          zIndex: -1,
          pointerEvents: "none",
        }}
        aria-hidden="true"
      >
        <div id="pdf-report-container">
          <PdfReportView ref={reportRef} report={report} chartData={chartData} chartImages={chartImages} />
        </div>
      </div>

      {/* ── Preview Modal ── */}
      {showPreview && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.65)",
            zIndex: 200,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            animation: "fadeIn 0.2s ease both",
            padding: "var(--space-4)",
          }}
          onClick={e => { if (e.target === e.currentTarget) setShowPreview(false); }}
        >
          {/* Modal header */}
          <div style={{
            width: "100%",
            maxWidth: "860px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "var(--space-3) var(--space-4)",
            background: "var(--color-bg)",
            borderBottom: "1px solid var(--color-border)",
            borderRadius: "4px 4px 0 0",
            flexShrink: 0,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
              <span style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>معاينة التقرير</span>
              <span style={{
                fontSize: "var(--text-2xs)", color: "var(--color-fg-muted)",
                background: "var(--color-surface)", padding: "2px 8px",
                border: "1px solid var(--color-border)",
              }}>PDF A4</span>
            </div>
            <div style={{ display: "flex", gap: "var(--space-3)" }}>
              <button
                onClick={() => { setShowPreview(false); handleExport(); }}
                disabled={isWorking}
                className="btn-press"
                style={{
                  display: "inline-flex", alignItems: "center", gap: "6px",
                  padding: "6px 16px",
                  background: "var(--color-fg)", color: "var(--color-bg)",
                  border: "none", borderRadius: "2px", cursor: "pointer",
                  fontSize: "var(--text-xs)", fontWeight: 600,
                  fontFamily: "var(--font-sans)",
                }}
              >
                <FileDown size={13} />
                تصدير PDF
              </button>
              <button
                onClick={() => setShowPreview(false)}
                style={{
                  background: "transparent", border: "none", cursor: "pointer",
                  color: "var(--color-fg-muted)", padding: "4px",
                  borderRadius: "4px", transition: "color var(--duration-base) var(--ease)",
                }}
                onMouseEnter={e => (e.currentTarget.style.color = "var(--color-fg)")}
                onMouseLeave={e => (e.currentTarget.style.color = "var(--color-fg-muted)")}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Preview scrollable area */}
          <div style={{
            width: "100%",
            maxWidth: "860px",
            flex: 1,
            overflowY: "auto",
            background: "#e5e5e5",
            boxShadow: "inset 0 2px 8px rgba(0,0,0,0.2)",
            padding: "32px",
            borderRadius: "0 0 4px 4px",
          }}>
            <div style={{
              background: "#ffffff",
              boxShadow: "0 4px 24px rgba(0,0,0,0.15)",
              margin: "0 auto",
              maxWidth: "794px",
            }}>
              <PdfReportView report={report} chartData={chartData} chartImages={chartImages} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
