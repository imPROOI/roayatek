/**
 * exportChart.ts
 * Utility to capture individual chart DOM elements as PNG images
 * and trigger a download.
 */

/**
 * Captures a DOM element by its id and downloads it as a PNG file.
 * @param elementId - The id of the chart container element
 * @param filename  - Desired filename (without extension)
 */
export async function exportChartAsPng(
  elementId: string,
  filename: string = "مخطط-رؤيتك"
): Promise<void> {
  const el = document.getElementById(elementId);
  if (!el) {
    console.warn(`Element #${elementId} not found`);
    return;
  }

  const root = document.documentElement;
  const isDark = root.classList.contains("dark");
  
  if (isDark) {
    root.classList.remove("dark");
    root.classList.add("light");
    await new Promise((r) => setTimeout(r, 150));
  }

  try {
    const html2canvas = (await import("html2canvas")).default;
    const canvas = await html2canvas(el, {
      backgroundColor: "#ffffff",
      scale: 2.5,
      logging: false,
      useCORS: true,
      allowTaint: true,
    });

    const dataUrl = canvas.toDataURL("image/png");

    // Trigger download
    const link = document.createElement("a");
    link.href = dataUrl;
    const safeName = filename
      .replace(/[<>:"/\\|?*]/g, "-")
      .replace(/\s+/g, "_");
    link.download = `${safeName}_${new Date().toISOString().slice(0, 10)}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    if (isDark) {
      root.classList.remove("light");
      root.classList.add("dark");
    }
  }
}

/**
 * Downloads cleaned data from the backend.
 * @param fileId - The file_id returned from the upload endpoint
 * @param format - "csv" or "xlsx"
 */
export async function downloadCleanedData(
  fileId: number,
  format: "csv" | "xlsx" = "csv"
): Promise<void> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  const response = await fetch(`${apiUrl}/download/${fileId}?format=${format}`);

  if (!response.ok) {
    throw new Error("فشل تحميل الملف المنظف");
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;

  // Extract filename from Content-Disposition header if available
  const disposition = response.headers.get("Content-Disposition");
  let filename = `cleaned_data.${format}`;
  if (disposition) {
    const match = disposition.match(/filename="?(.+?)"?$/);
    if (match) filename = match[1];
  }

  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
