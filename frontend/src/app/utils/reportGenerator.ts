/**
 * generateAnalystReport
 * Produces a structured analyst-grade report from raw dashboard data.
 * All text is in Arabic.
 */

export interface ReportKpi {
  title: string;
  value: string;
  trend: string;
  trendUp: boolean;
}

export interface ReportConcern {
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
}

export interface ReportRecommendation {
  priority: number;
  title: string;
  detail: string;
}

export interface AnalystReport {
  generatedAt: string;
  filename: string;
  qualityScore: number;
  rowCount: number;
  columnCount: number;
  missingValues: number;
  droppedColumns: string[];
  executiveSummary: string;
  kpis: ReportKpi[];
  trends: string[];
  recommendedKpis: string[];
  concerns: ReportConcern[];
  recommendations: ReportRecommendation[];
}

interface RawData {
  dataSummary: Record<string, unknown> | null;
  aiInsights: {
    insights?: string;
    kpis?: ReportKpi[];
    trends?: string[];
    recommended_kpis?: string[];
  } | null;
  kpis: ReportKpi[];
}

export function generateAnalystReport(raw: RawData): AnalystReport {
  const { dataSummary, aiInsights, kpis } = raw;

  // ── Extract summary fields ──────────────────────────────
  const rowCount =
    typeof dataSummary?.row_count === "number" ? dataSummary.row_count :
    typeof dataSummary?.rows === "number" ? dataSummary.rows : 0;

  const columnCount =
    typeof dataSummary?.column_count === "number" ? dataSummary.column_count :
    typeof dataSummary?.columns === "number" ? dataSummary.columns :
    (dataSummary?.columns && typeof dataSummary.columns === "object")
      ? Object.keys(dataSummary.columns as object).length : 0;

  const missingValues = typeof dataSummary?.missing_values_after_cleaning === "number"
    ? dataSummary.missing_values_after_cleaning : 0;

  const droppedColumns: string[] = Array.isArray(dataSummary?.dropped_columns)
    ? dataSummary.dropped_columns as string[] : [];

  const filename = typeof dataSummary?.filename === "string"
    ? dataSummary.filename : "مجموعة البيانات";

  const missingPct = rowCount > 0 && columnCount > 0
    ? Math.round((missingValues / (rowCount * columnCount)) * 100) : 0;

  // ── Quality Score ────────────────────────────────────────
  let qualityScore = 100;
  if (missingPct > 20) qualityScore -= 30;
  else if (missingPct > 10) qualityScore -= 15;
  else if (missingPct > 5) qualityScore -= 8;
  if (droppedColumns.length > 3) qualityScore -= 20;
  else if (droppedColumns.length > 0) qualityScore -= droppedColumns.length * 5;
  if (rowCount < 50) qualityScore -= 20;
  else if (rowCount < 200) qualityScore -= 8;
  qualityScore = Math.max(30, qualityScore);

  // ── Concerns ─────────────────────────────────────────────
  const concerns: ReportConcern[] = [];

  if (droppedColumns.length > 0) {
    concerns.push({
      severity: droppedColumns.length > 3 ? "high" : "medium",
      title: `تم حذف ${droppedColumns.length} عمود${droppedColumns.length > 1 ? "اً" : ""}`,
      detail: `الأعمدة التالية تجاوزت نسبة القيم المفقودة 50٪ وتم إزالتها تلقائياً: ${droppedColumns.join("، ")}. يُنصح بمراجعة مصدر هذه البيانات وإصلاحها قبل التحليل النهائي.`,
    });
  }

  if (missingPct > 10) {
    concerns.push({
      severity: missingPct > 20 ? "high" : "medium",
      title: `نسبة القيم المفقودة مرتفعة (${missingPct}٪)`,
      detail: `يوجد ${missingValues.toLocaleString("ar-SA")} قيمة مفقودة في مجموعة البيانات بعد التنظيف. النسبة المرتفعة قد تؤثر على دقة التحليلات الإحصائية والتنبؤات.`,
    });
  } else if (missingPct > 0) {
    concerns.push({
      severity: "low",
      title: `قيم مفقودة طفيفة (${missingPct}٪)`,
      detail: `تم التعامل مع ${missingValues} قيمة مفقودة عبر الاستبدال بالوسيط للأعمدة الرقمية والقيمة الأكثر تكراراً للأعمدة النصية.`,
    });
  }

  if (rowCount < 50) {
    concerns.push({
      severity: "high",
      title: "حجم العينة صغير جداً",
      detail: `مجموعة البيانات تحتوي على ${rowCount} صف فقط. هذا الحجم غير كافٍ لاستخلاص استنتاجات إحصائية موثوقة. يُوصى بجمع بيانات إضافية للوصول إلى 500 سجل على الأقل.`,
    });
  } else if (rowCount < 200) {
    concerns.push({
      severity: "medium",
      title: "حجم العينة محدود",
      detail: `${rowCount} سجل مقبول للتحليل الأولي، لكن زيادة حجم العينة ستُحسّن دقة النماذج التنبؤية ودلالة النتائج الإحصائية.`,
    });
  }

  if (columnCount < 3) {
    concerns.push({
      severity: "medium",
      title: "عدد الأعمدة محدود",
      detail: "عدد المتغيرات القليل يُقيّد إمكانية التحليل متعدد الأبعاد وقد يُفوّت علاقات مهمة بين المتغيرات.",
    });
  }

  if (concerns.length === 0) {
    concerns.push({
      severity: "low",
      title: "جودة البيانات ممتازة",
      detail: "لا توجد مشكلات جوهرية في البيانات. يمكن الاستمرار في التحليل بثقة عالية.",
    });
  }

  // ── Recommendations ──────────────────────────────────────
  const recommendations: ReportRecommendation[] = [];
  let prio = 1;

  if (droppedColumns.length > 0) {
    recommendations.push({
      priority: prio++,
      title: "إعادة مراجعة مصادر البيانات المفقودة",
      detail: `راجع نظام جمع البيانات للأعمدة المحذوفة (${droppedColumns.slice(0, 3).join("، ")}${droppedColumns.length > 3 ? "..." : ""}) لتحديد سبب التقصير وإصلاحه.`,
    });
  }

  if (aiInsights?.recommended_kpis && aiInsights.recommended_kpis.length > 0) {
    recommendations.push({
      priority: prio++,
      title: "تتبّع مؤشرات الأداء المقترحة",
      detail: `بناءً على تحليل البيانات، يُوصى بإنشاء لوحة تتبع لـ: ${aiInsights.recommended_kpis.join("، ")}.`,
    });
  }

  recommendations.push({
    priority: prio++,
    title: "تحديث البيانات بشكل دوري",
    detail: "للحصول على رؤى دقيقة ومتجددة، يُوصى بإعادة تحميل وتحليل البيانات بشكل أسبوعي أو شهري حسب طبيعة النشاط.",
  });

  if (rowCount < 500) {
    recommendations.push({
      priority: prio++,
      title: "توسيع مجموعة البيانات",
      detail: "زيادة حجم السجلات إلى 500+ ستُمكّن من استخدام نماذج تنبؤية أكثر دقة وتقليل هامش الخطأ الإحصائي.",
    });
  }

  recommendations.push({
    priority: prio++,
    title: "إجراء تحليل الارتباط بين المتغيرات",
    detail: "تحليل معاملات الارتباط (Correlation Matrix) بين الأعمدة الرقمية سيُكشف عن علاقات خفية قد تُوجّه قرارات استراتيجية مهمة.",
  });

  // ── Executive Summary ────────────────────────────────────
  const executiveSummary = aiInsights?.insights ||
    `تُظهر مجموعة البيانات المُحللة (${rowCount.toLocaleString("ar-SA")} سجل، ${columnCount} متغير) نمطاً يستحق الدراسة المعمّقة. جودة البيانات بلغت ${qualityScore}٪ بعد عمليات التنظيف الآلي. ${droppedColumns.length > 0 ? `تم استبعاد ${droppedColumns.length} عمود لتجاوزه حد القيم المفقودة المقبول.` : "لم يُستبعد أي عمود من التحليل."} ${missingPct > 5 ? `يُنصح بالحذر عند تفسير النتائج في ظل نسبة القيم المفقودة (${missingPct}٪).` : "نسبة القيم المفقودة في حدودها المقبولة."}`;

  return {
    generatedAt: new Date().toLocaleString("ar-SA", {
      year: "numeric", month: "long", day: "numeric",
      hour: "2-digit", minute: "2-digit",
    }),
    filename,
    qualityScore,
    rowCount,
    columnCount,
    missingValues,
    droppedColumns,
    executiveSummary,
    kpis: kpis.length > 0 ? kpis : [],
    trends: aiInsights?.trends ?? [],
    recommendedKpis: aiInsights?.recommended_kpis ?? [],
    concerns,
    recommendations,
  };
}
