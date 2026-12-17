/**
 * exportToPdf
 * Captures the PdfReportView element via html2canvas and paginates
 * cleanly along [data-pdf-block="true"] boundaries so charts, tables,
 * and paragraphs are never sliced in half across A4 pages.
 */

export interface ChartImages {
  area?: string;
  bar?: string;
  pie?: string;
}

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

export async function captureCharts(): Promise<ChartImages> {
  const [area, bar, pie] = await Promise.all([
    captureElement("chart-area"),
    captureElement("chart-bar"),
    captureElement("chart-pie"),
  ]);
  return { area, bar, pie };
}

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

  const SCALE = 2;
  const A4_W = 210;
  const A4_H = 297;
  const TOP_MARGIN_MM = 6;
  const BOTTOM_FOOTER_MM = 10;

  // Measure logical block bottoms BEFORE capture so page breaks snap cleanly between blocks
  const containerRect = el.getBoundingClientRect();
  const blockElements = Array.from(el.querySelectorAll<HTMLElement>('[data-pdf-block="true"]'));
  const blockBounds = blockElements.map((b) => {
    const r = b.getBoundingClientRect();
    return {
      topPx: (r.top - containerRect.top) * SCALE,
      bottomPx: (r.bottom - containerRect.top) * SCALE,
    };
  });

  const canvas = await html2canvas(el, {
    backgroundColor: "#ffffff",
    scale: SCALE,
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

  const canvasPxW = canvas.width;
  const canvasPxH = canvas.height;
  const mmPerPx = A4_W / canvasPxW;

  // Calculate smart page slice boundaries in canvas pixels
  const slices: Array<{ startPx: number; endPx: number; isFirst: boolean }> = [];
  let cursorPx = 0;

  while (cursorPx < canvasPxH - 2) {
    const isFirst = cursorPx === 0;
    const usableHeightMm = A4_H - (isFirst ? 0 : TOP_MARGIN_MM) - BOTTOM_FOOTER_MM;
    const maxSlicePx = usableHeightMm / mmPerPx;
    const hardLimitPx = Math.min(canvasPxH, cursorPx + maxSlicePx);

    let chosenEndPx = hardLimitPx;
    if (hardLimitPx < canvasPxH && blockBounds.length > 0) {
      // Find the last block ending comfortably before hardLimitPx
      const fitting = blockBounds.filter(
        (b) => b.bottomPx > cursorPx + 20 && b.bottomPx <= hardLimitPx
      );
      if (fitting.length > 0) {
        const lastFit = fitting[fitting.length - 1];
        // Add a small visual breathing pad (up to 6px) without exceeding hardLimitPx
        chosenEndPx = Math.min(hardLimitPx, Math.ceil(lastFit.bottomPx) + 4);
      }
    }

    if (chosenEndPx <= cursorPx) {
      chosenEndPx = Math.min(canvasPxH, cursorPx + maxSlicePx);
    }

    slices.push({ startPx: cursorPx, endPx: chosenEndPx, isFirst });
    cursorPx = chosenEndPx;
  }

  const totalPages = slices.length;

  slices.forEach((slice, idx) => {
    if (idx > 0) pdf.addPage();

    const srcH = Math.max(1, Math.round(slice.endPx - slice.startPx));
    const sliceCanvas = document.createElement("canvas");
    sliceCanvas.width = canvasPxW;
    sliceCanvas.height = srcH;
    const ctx = sliceCanvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvasPxW, srcH);
    ctx.drawImage(canvas, 0, slice.startPx, canvasPxW, srcH, 0, 0, canvasPxW, srcH);

    const sliceData = sliceCanvas.toDataURL("image/jpeg", 0.95);
    const sliceHeightMm = srcH * mmPerPx;
    const topOffsetMm = slice.isFirst ? 0 : TOP_MARGIN_MM;

    pdf.addImage(sliceData, "JPEG", 0, topOffsetMm, A4_W, sliceHeightMm, undefined, "FAST");

    // Clean page footer with page numbering
    pdf.setFontSize(8.5);
    pdf.setTextColor(130, 130, 130);
    pdf.text(`${idx + 1} / ${totalPages}`, A4_W / 2, A4_H - 4.5, { align: "center" });
  });

  onProgress?.(95);

  pdf.setProperties({
    title: `تقرير تحليل البيانات — ${filename}`,
    subject: "تقرير تحليلي علمي من منصة رؤيتك",
    author: "منصة رؤيتك",
    creator: "رؤيتك — تحليل البيانات بالذكاء الاصطناعي",
    keywords: "تحليل بيانات, إحصاء وصفي, ارتباط بيرسون, KPI, رؤيتك",
  });

  const safeFilename = filename
    .replace(/[<>:"/\\|?*]/g, "-")
    .replace(/\s+/g, "_");

  pdf.save(`${safeFilename}_${new Date().toISOString().slice(0, 10)}.pdf`);

  onProgress?.(100);
}
