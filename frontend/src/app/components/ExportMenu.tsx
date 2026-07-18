"use client";

import { useState, useRef, useEffect } from "react";
import {
  Download,
  FileDown,
  FileSpreadsheet,
  Image as ImageIcon,
  ChevronDown,
} from "lucide-react";
import { downloadCleanedData } from "../utils/exportChart";

interface ExportMenuProps {
  fileId: number | null;
  onExportChartPng?: (chartId: string, chartName: string) => void;
  chartIds?: { id: string; name: string }[];
}

export function ExportMenu({
  fileId,
  onExportChartPng,
  chartIds = [],
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleDownload = async (format: "csv" | "xlsx") => {
    if (!fileId) return;
    setDownloading(format);
    try {
      await downloadCleanedData(fileId, format);
    } catch (err) {
      console.error("Download failed:", err);
    } finally {
      setDownloading(null);
    }
  };

  const itemStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "8px 14px",
    background: "transparent",
    border: "none",
    width: "100%",
    textAlign: "right",
    cursor: "pointer",
    fontSize: "var(--text-xs)",
    fontWeight: 500,
    color: "var(--color-fg)",
    fontFamily: "var(--font-sans)",
    transition: "background 0.15s ease",
  };

  return (
    <div ref={menuRef} style={{ position: "relative" }}>
      {/* Trigger Button */}
      <button
        onClick={() => setOpen(!open)}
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
          transition:
            "border-color var(--duration-base) var(--ease), background var(--duration-base) var(--ease)",
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.borderColor =
            "var(--color-fg)";
          (e.currentTarget as HTMLElement).style.background =
            "var(--color-surface)";
        }}
        onMouseLeave={(e) => {
          if (!open) {
            (e.currentTarget as HTMLElement).style.borderColor =
              "var(--color-border)";
            (e.currentTarget as HTMLElement).style.background = "transparent";
          }
        }}
      >
        <Download size={13} />
        تصدير
        <ChevronDown
          size={12}
          style={{
            transition: "transform 0.2s ease",
            transform: open ? "rotate(180deg)" : "none",
          }}
        />
      </button>

      {/* Dropdown Menu */}
      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            minWidth: "220px",
            background: "var(--color-bg)",
            border: "1px solid var(--color-border)",
            borderRadius: "4px",
            boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
            zIndex: 100,
            animation: "fadeIn 0.15s ease",
            overflow: "hidden",
          }}
        >
          {/* Section: Data Files */}
          <div
            style={{
              padding: "8px 14px 4px",
              fontSize: "var(--text-2xs)",
              fontWeight: 600,
              color: "var(--color-fg-muted)",
              textTransform: "uppercase",
              letterSpacing: "0.1em",
            }}
          >
            البيانات المنظفة
          </div>

          <button
            style={itemStyle}
            disabled={!fileId || downloading === "csv"}
            onClick={() => handleDownload("csv")}
            onMouseEnter={(e) =>
              ((e.currentTarget as HTMLElement).style.background =
                "var(--color-surface)")
            }
            onMouseLeave={(e) =>
              ((e.currentTarget as HTMLElement).style.background =
                "transparent")
            }
          >
            <FileDown size={14} style={{ color: "var(--color-fg-muted)" }} />
            {downloading === "csv" ? "جاري التحميل…" : "تحميل CSV"}
          </button>

          <button
            style={itemStyle}
            disabled={!fileId || downloading === "xlsx"}
            onClick={() => handleDownload("xlsx")}
            onMouseEnter={(e) =>
              ((e.currentTarget as HTMLElement).style.background =
                "var(--color-surface)")
            }
            onMouseLeave={(e) =>
              ((e.currentTarget as HTMLElement).style.background =
                "transparent")
            }
          >
            <FileSpreadsheet
              size={14}
              style={{ color: "var(--color-fg-muted)" }}
            />
            {downloading === "xlsx" ? "جاري التحميل…" : "تحميل Excel"}
          </button>

          {/* Section: Chart Images */}
          {chartIds.length > 0 && (
            <>
              <div
                style={{
                  height: "1px",
                  background: "var(--color-border)",
                  margin: "4px 0",
                }}
              />
              <div
                style={{
                  padding: "8px 14px 4px",
                  fontSize: "var(--text-2xs)",
                  fontWeight: 600,
                  color: "var(--color-fg-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.1em",
                }}
              >
                المخططات كصور
              </div>

              {chartIds.map((chart) => (
                <button
                  key={chart.id}
                  style={itemStyle}
                  onClick={() => {
                    onExportChartPng?.(chart.id, chart.name);
                    setOpen(false);
                  }}
                  onMouseEnter={(e) =>
                    ((e.currentTarget as HTMLElement).style.background =
                      "var(--color-surface)")
                  }
                  onMouseLeave={(e) =>
                    ((e.currentTarget as HTMLElement).style.background =
                      "transparent")
                  }
                >
                  <ImageIcon
                    size={14}
                    style={{ color: "var(--color-fg-muted)" }}
                  />
                  📸 {chart.name}
                </button>
              ))}
            </>
          )}

          {/* No file warning */}
          {!fileId && (
            <div
              style={{
                padding: "8px 14px",
                fontSize: "var(--text-2xs)",
                color: "var(--color-fg-muted)",
                fontStyle: "italic",
              }}
            >
              ارفع ملفاً أولاً لتفعيل التحميل
            </div>
          )}
        </div>
      )}
    </div>
  );
}
