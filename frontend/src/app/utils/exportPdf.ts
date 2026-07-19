/**
 * exportToPdf
 * Captures the PdfReportView element via html2canvas then
 * splits it into A4 pages and saves as PDF with jsPDF.
 *
 * Also optionally captures live chart elements from the
 * dashboard and injects them into the report before export.
 */

export interface ChartImages {
  area?: string;
  bar?: string;
  pie?: string;
}

/** Capture a DOM element by id to a base64 PNG */
async function captureElement(id: string): Promise<string | undefined> {
  const el = document.getElementById(id);
  if (!el) return undefined;

  const html2canvas = (await import("html2canvas")).default;
  const canvas = await html2canvas(el, {
    backgroundColor: "#ffffff",
    scale: 1.5,
    logging: false,
    useCORS: true,
    allowTaint: true,
  });
  return canvas.toDataURL("image/png");
}

/** Capture all chart elements from the dashboard */
export async function captureCharts(): Promise<ChartImages> {
  const root = document.documentElement;
  const isDark = root.classList.contains("dark");
  
  if (isDark) {
    root.classList.remove("dark");
    root.classList.add("light");
    // Give the browser a moment to apply light mode CSS variables
    await new Promise((r) => setTimeout(r, 150));
  }

  try {
    const [area, bar, pie] = await Promise.all([
      captureElement("chart-area"),
      captureElement("chart-bar"),
      captureElement("chart-pie"),
    ]);
    return { area, bar, pie };
  } finally {
    if (isDark) {
      root.classList.remove("light");
      root.classList.add("dark");
    }
  }
}

/**
 * Main export function.
 * @param reportElementId  - id of the hidden <div> containing PdfReportView
 * @param filename         - output file name (without .pdf)
 * @param onProgress       - optional progress callback (0-100)
 */
export async function exportToPdf(
  reportElementId: string,
  filename: string = "تقرير-رؤيتك",
  onProgress?: (pct: number) => void
): Promise<void> {
  onProgress?.(5);

  const el = document.getElementById(reportElementId);
  if (!el) throw new Error("Report element not found");

  const html2canvas = (await import("html2canvas")).default;
  const { default: jsPDF } = await import("jspdf");

  onProgress?.(20);

  // A4 dimensions in mm
  const A4_W = 210;
  const A4_H = 297;

  // Render the full report to canvas at 2× resolution
  const canvas = await html2canvas(el, {
    backgroundColor: "#ffffff",
    scale: 2,
    logging: false,
    useCORS: true,
    allowTaint: true,
    width: 794,
    windowWidth: 794,
  });

  onProgress?.(70);

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const imgData = canvas.toDataURL("image/jpeg", 0.95);

  // Canvas dimensions in pixels
  const canvasPxW = canvas.width;
  const canvasPxH = canvas.height;

  // How many mm per pixel
  const mmPerPx = A4_W / canvasPxW;

  // Total height of content in mm
  const totalHeightMm = canvasPxH * mmPerPx;

  let remainingMm = totalHeightMm;
  let pageTop = 0;           // top of current slice in mm
  let pageIndex = 0;

  while (remainingMm > 0) {
    if (pageIndex > 0) pdf.addPage();

    const sliceHeightMm = Math.min(A4_H, remainingMm);

    // src rect in canvas pixels
    const srcY = (pageTop / mmPerPx);
    const srcH = (sliceHeightMm / mmPerPx);

    // Slice the canvas
    const sliceCanvas = document.createElement("canvas");
    sliceCanvas.width = canvasPxW;
    sliceCanvas.height = srcH;
    const ctx = sliceCanvas.getContext("2d")!;
    ctx.drawImage(canvas, 0, srcY, canvasPxW, srcH, 0, 0, canvasPxW, srcH);

    const sliceData = sliceCanvas.toDataURL("image/jpeg", 0.95);
    pdf.addImage(sliceData, "JPEG", 0, 0, A4_W, sliceHeightMm, undefined, "FAST");

    pageTop += sliceHeightMm;
    remainingMm -= sliceHeightMm;
    pageIndex++;
  }

  onProgress?.(95);

  // Add metadata
  pdf.setProperties({
    title: `تقرير تحليل البيانات — ${filename}`,
    subject: "تقرير تحليلي احترافي من منصة رؤيتك",
    author: "منصة رؤيتك",
    creator: "رؤيتك — تحليل البيانات بالذكاء الاصطناعي",
    keywords: "تحليل بيانات, KPI, ذكاء اصطناعي, رؤيتك",
  });

  const safeFilename = filename
    .replace(/[<>:"/\\|?*]/g, "-")
    .replace(/\s+/g, "_");

  pdf.save(`${safeFilename}_${new Date().toISOString().slice(0, 10)}.pdf`);

  onProgress?.(100);
}
