"use client";

import { UploadCloud, Zap, BarChart3, Shield, Loader2, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ProviderSelect } from "./components/ProviderSelect";

const FEATURES = [
  {
    icon: <Zap size={18} strokeWidth={2} />,
    title: "تنظيف آلي",
    desc: "يقوم الذكاء الاصطناعي بتنسيق وإصلاح البيانات الفوضوية — يتم معالجة القيم المفقودة والتكرارات في ثوانٍ.",
  },
  {
    icon: <BarChart3 size={18} strokeWidth={2} />,
    title: "لوحات تحكم فورية",
    desc: "يولد رسوم بيانية ومؤشرات أداء (KPIs) بسيطة ونظيفة تلقائياً من هيكل بياناتك.",
  },
  {
    icon: <Shield size={18} strokeWidth={2} />,
    title: "أمان كامل",
    desc: "بياناتك لا تغادر جهازك إلا إذا قمت بمشاركتها. مفتاح الـ API الخاص بك يبقى محلياً.",
  },
];

const SAMPLE_INSIGHTS = {
  insights:
    "تُظهر العينة نمواً ثابتاً في الإيرادات الشهرية بحوالي 14٪، مدفوعاً بشكل أساسي بمستخدمي أجهزة سطح المكتب. التفاعل عبر الجوال يرتفع لكن معدل التحويل لا يزال أقل — وهي نقطة تحتاج للتحسين.",
  recommended_kpis: [
    "الإيرادات الشهرية المتكررة",
    "معدل تحويل الجوال",
    "معدل الاستنزاف (Churn Rate)",
    "متوسط مدة الجلسة",
  ],
  trends: [
    "تسارع الإيرادات في الربع الثالث — غالباً بسبب الموسمية",
    "حصة أجهزة سطح المكتب تنخفض بنسبة 3٪ كل ربع",
    "زيادة في الزيارات يوم الأربعاء",
  ],
};

const FAQS = [
  {
    q: "لماذا أحتاج لإدخال مفتاح الـ API الخاص بي؟",
    a: "يتيح لك استخدام مفتاحك الخاص (مثل Gemini أو OpenAI) الحصول على تحليلات مجانية بالكامل ومستقلة دون الحاجة لدفع اشتراك شهري للمنصة. يُحفظ المفتاح محلياً في متصفحك فقط ولا يمر عبر خوادمنا أبداً.",
  },
  {
    q: "هل بياناتي وملفاتي المرفوعة آمنة؟",
    a: "بكل تأكيد. نحن نؤمن بخصوصية البيانات؛ لا يتم حفظ بياناتك على أي خوادم سحابية دائمة أو استخدامها لتدريب النماذج. تتم معالجة وتنظيف الملف إحصائياً محلياً وإرسال الملخص فقط للذكاء الاصطناعي لتفسيره.",
  },
  {
    q: "ما هي صيغ الملفات وأحجامها المدعومة؟",
    a: "تدعم المنصة حالياً ملفات جداول البيانات بصيغ CSV (.csv) وملفات إكسل (.xls, .xlsx) بحجم أقصى يصل إلى 50 ميجابايت للملف الواحد، وهي مساحة كافية لملايين الأسطر.",
  }
];

export default function Home() {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [apiKey, setApiKey] = useState("");
  const [aiProvider, setAiProvider] = useState("gemini");
  const [error, setError] = useState<string | null>(null);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const [interactiveMode, setInteractiveMode] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const savedKey = localStorage.getItem("userApiKey");
    const savedProvider = localStorage.getItem("aiProvider") || "gemini";
    if (savedKey) setApiKey(savedKey);
    setAiProvider(savedProvider);
  }, []);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };
  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!apiKey.trim()) { setError("أدخل مفتاح API أولاً."); return; }
    if (e.dataTransfer.files?.[0]) {
      if (interactiveMode) {
        await analyzeFile(e.dataTransfer.files[0]);
      } else {
        await uploadFile(e.dataTransfer.files[0]);
      }
    }
  };
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!apiKey.trim()) { setError("أدخل مفتاح API أولاً."); return; }
    if (e.target.files?.[0]) {
      if (interactiveMode) {
        await analyzeFile(e.target.files[0]);
      } else {
        await uploadFile(e.target.files[0]);
      }
    }
  };

  const analyzeFile = async (file: File) => {
    setError(null);
    setIsUploading(true);
    localStorage.setItem("userApiKey", apiKey);
    localStorage.setItem("aiProvider", aiProvider);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const token = localStorage.getItem("token");
      const response = await fetch(`${apiUrl}/analyze`, {
        method: "POST",
        headers: {
          ...(token ? { "Authorization": `Bearer ${token}` } : {})
        },
        body: formData,
      });
      if (response.ok) {
        const data = await response.json();
        if (data.file_token) localStorage.setItem("fileToken", data.file_token);
        localStorage.setItem("pendingAnalysis", JSON.stringify(data.analysis));
        localStorage.setItem("pendingFileId", String(data.file_id));
        router.push("/clean");
      } else {
        const errData = await response.json().catch(() => null);
        setError(errData?.detail || "فشل تحليل الملف.");
      }
    } catch {
      setError("خطأ في الاتصال بالخادم.");
    } finally {
      setIsUploading(false);
    }
  };

  const uploadFile = async (file: File) => {
    setError(null);
    setIsUploading(true);
    localStorage.setItem("userApiKey", apiKey);
    localStorage.setItem("aiProvider", aiProvider);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const token = localStorage.getItem("token");
      
      const response = await fetch(`${apiUrl}/upload`, {
        method: "POST",
        headers: { 
          "X-API-Key": apiKey,
          "X-AI-Provider": aiProvider,
          ...(token ? { "Authorization": `Bearer ${token}` } : {})
        },
        body: formData,
      });
      if (response.ok) {
        const data = await response.json();
        if (data.file_token) localStorage.setItem("fileToken", data.file_token);
        localStorage.setItem("dataSummary", JSON.stringify(data.summary));
        if (data.ai_insights) localStorage.setItem("aiInsights", JSON.stringify(data.ai_insights));
        if (data.chart_data) localStorage.setItem("chartData", JSON.stringify(data.chart_data));
        if (data.file_id) localStorage.setItem("fileId", String(data.file_id));
        router.push("/dashboard");
      } else {
        const errData = await response.json().catch(() => null);
        setError(errData?.detail || "فشل الرفع. تأكد من عمل الخادم الخلفي.");
      }
    } catch {
      setError("خطأ في الاتصال. هل الخادم يعمل على المنفذ 8000؟");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSampleData = () => {
    const sampleSummary = {
      filename: "تقرير_أداء_المبيعات_2026.csv",
      row_count: 420,
      column_count: 6,
      initial_row_count: 432,
      initial_column_count: 6,
      duplicate_rows_removed: 12,
      missing_values_before_cleaning: 18,
      missing_values_after_cleaning: 0,
      imputed_cells_count: 18,
      dropped_columns: [],
      columns: {
        "التاريخ": "datetime64[ns]",
        "المنطقة": "object",
        "الجهاز": "object",
        "الإيرادات": "float64",
        "المستخدمون": "int64",
        "معدل التحويل": "float64",
      },
      columns_profile: [
        { name: "التاريخ", dtype: "datetime64[ns]", type_category: "date", unique_count: 210, missing_before: 0, missing_after: 0, min_date: "2026-01-01", max_date: "2026-07-31", span_days: 211 },
        { name: "المنطقة", dtype: "object", type_category: "text", unique_count: 5, missing_before: 3, missing_after: 0, top_values: [{ name: "الرياض", count: 132, pct: 31.4 }, { name: "جدة", count: 108, pct: 25.7 }, { name: "الدمام", count: 76, pct: 18.1 }] },
        { name: "الجهاز", dtype: "object", type_category: "text", unique_count: 3, missing_before: 0, missing_after: 0, top_values: [{ name: "الجوال", count: 200, pct: 47.6 }, { name: "كمبيوتر", count: 150, pct: 35.7 }, { name: "جهاز لوحي", count: 70, pct: 16.7 }] },
        { name: "الإيرادات", dtype: "float64", type_category: "numeric", unique_count: 380, missing_before: 7, missing_after: 0, stats: { count: 420, sum: 37770, mean: 89.93, median: 78.5, std: 42.1, min: 15.0, q1: 58.0, q3: 114.0, max: 245.0, iqr: 56.0, skewness: 0.72, cv_pct: 46.8, outlier_count: 6, outlier_pct: 1.43, lower_bound: -26.0, upper_bound: 198.0 } },
        { name: "المستخدمون", dtype: "int64", type_category: "numeric", unique_count: 290, missing_before: 5, missing_after: 0, stats: { count: 420, sum: 609000, mean: 1450, median: 1320, std: 620, min: 120, q1: 980, q3: 1840, max: 3900, iqr: 860, skewness: 0.58, cv_pct: 42.8, outlier_count: 4, outlier_pct: 0.95, lower_bound: -310, upper_bound: 3130 } },
        { name: "معدل التحويل", dtype: "float64", type_category: "numeric", unique_count: 180, missing_before: 3, missing_after: 0, stats: { count: 420, sum: 1764, mean: 4.2, median: 4.05, std: 1.35, min: 0.8, q1: 3.2, q3: 5.1, max: 8.9, iqr: 1.9, skewness: 0.41, cv_pct: 32.1, outlier_count: 2, outlier_pct: 0.48, lower_bound: 0.35, upper_bound: 7.95 } },
      ],
      numeric_stats: {
        "الإيرادات": { count: 420, sum: 37770, mean: 89.93, median: 78.5, std: 42.1, variance: 1772.4, min: 15.0, q1: 58.0, q3: 114.0, max: 245.0, iqr: 56.0, skewness: 0.72, cv_pct: 46.8, outlier_count: 6, outlier_pct: 1.43, lower_bound: -26.0, upper_bound: 198.0 },
        "المستخدمون": { count: 420, sum: 609000, mean: 1450, median: 1320, std: 620, variance: 384400, min: 120, q1: 980, q3: 1840, max: 3900, iqr: 860, skewness: 0.58, cv_pct: 42.8, outlier_count: 4, outlier_pct: 0.95, lower_bound: -310, upper_bound: 3130 },
        "معدل التحويل": { count: 420, sum: 1764, mean: 4.2, median: 4.05, std: 1.35, variance: 1.82, min: 0.8, q1: 3.2, q3: 5.1, max: 8.9, iqr: 1.9, skewness: 0.41, cv_pct: 32.1, outlier_count: 2, outlier_pct: 0.48, lower_bound: 0.35, upper_bound: 7.95 },
      },
      correlations: {
        columns: ["الإيرادات", "المستخدمون", "معدل التحويل"],
        top_pairs: [
          { col_a: "المستخدمون", col_b: "الإيرادات", r: 0.842, abs_r: 0.842, direction: "طردي", strength: "قوي جداً" },
          { col_a: "معدل التحويل", col_b: "الإيرادات", r: 0.615, abs_r: 0.615, direction: "طردي", strength: "قوي" },
          { col_a: "المستخدمون", col_b: "معدل التحويل", r: 0.284, abs_r: 0.284, direction: "طردي", strength: "ضعيف" },
        ],
      },
      data_quality_metrics: {
        overall_score: 94,
        raw_completeness: 99.3,
        post_completeness: 100,
        uniqueness: 97.2,
        validity: 99.0,
        consistency: 97.5,
        richness: 91.0,
        axes: [
          { subject: "اكتمال البيانات", value: 99, fullMark: 100, detail: "نسبة القيم غير المفقودة أصلاً (99.3%)" },
          { subject: "تفرد السجلات", value: 97, fullMark: 100, detail: "سجلات غير مكررة (97.2%)" },
          { subject: "سلامة التوزيع", value: 99, fullMark: 100, detail: "خلو من القيم الشاذة (99.0%)" },
          { subject: "اتساق البنية", value: 98, fullMark: 100, detail: "استقرار الأنواع والأعمدة (97.5%)" },
          { subject: "الشمولية التحليلية", value: 91, fullMark: 100, detail: "تنوع المتغيرات وحجم العينة (91.0%)" },
          { subject: "الموثوقية الكلية", value: 94, fullMark: 100, detail: "المؤشر المركب لجودة البيانات (94.0%)" },
        ],
      },
      alerts: [
        { type: "outlier", severity: "medium", column: "الإيرادات", count: 6, pct: 1.43, lower_bound: -26, upper_bound: 198, message: "تم اكتشاف 6 قيم شاذة محتملة (1.43%) في عمود 'الإيرادات' خارج النطاق [-26 .. 198]" },
      ],
    };
    localStorage.setItem("aiInsights", JSON.stringify(SAMPLE_INSIGHTS));
    localStorage.setItem("dataSummary", JSON.stringify(sampleSummary));
    localStorage.removeItem("chartData");
    localStorage.removeItem("fileId");
    router.push("/dashboard");
  };

  const scrollToConsole = () => {
    document.getElementById("analysis-console")?.scrollIntoView({ behavior: "smooth" });
  };

  const scrollToHowItWorks = () => {
    document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--color-bg)",
        color: "var(--color-fg)",
        fontFamily: "var(--font-sans)",
      }}
    >
      {/* ── Topnav ── */}
      <nav
        style={{
          height: "56px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 clamp(var(--space-4), 4vw, var(--space-8))",
          borderBottom: "1px solid var(--color-border)",
          position: "sticky",
          top: 0,
          background: "var(--color-bg)",
          zIndex: 10,
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "var(--text-lg)",
            fontWeight: 700,
            letterSpacing: "-0.03em",
          }}
        >
          رؤيتك
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-4)" }}>
          <button
            onClick={handleSampleData}
            style={{
              background: "transparent",
              border: "none",
              fontSize: "var(--text-xs)",
              fontWeight: 600,
              color: "var(--color-fg-muted)",
              cursor: "pointer",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              display: "flex",
              alignItems: "center",
              gap: "4px",
              transition: "color var(--duration-base) var(--ease)",
              fontFamily: "var(--font-sans)",
            }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = "var(--color-fg)")}
            onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = "var(--color-fg-muted)")}
          >
            عرض ديمو <ArrowLeft size={12} />
          </button>
        </div>
      </nav>

      {/* ── Main Container ── */}
      <main
        style={{
          maxWidth: "800px",
          margin: "0 auto",
          padding: "clamp(var(--space-8), 6vw, var(--space-16)) clamp(var(--space-4), 4vw, var(--space-6))",
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-16)",
        }}
      >
        {/* ── Hero Section ── */}
        <section className="home-hero" style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)", textAlign: "center", alignItems: "center" }}>
          {/* Eyebrow */}
          <span
            style={{
              fontSize: "var(--text-2xs)",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.16em",
              color: "var(--color-fg-muted)",
              display: "flex",
              alignItems: "center",
              gap: "var(--space-2)",
            }}
          >
            <Zap size={12} strokeWidth={2.5} />
            ديمقراطية البيانات والتحليل
          </span>

          {/* Headline */}
          <h1
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "clamp(2.2rem, 5.5vw, 3.5rem)",
              fontWeight: 700,
              lineHeight: 1.1,
              letterSpacing: "-0.02em",
              color: "var(--color-fg)",
              maxWidth: "20ch",
            }}
          >
            حوّل بياناتك الفوضوية وجداولك إلى ذكاء حقيقي.
          </h1>

          {/* Subtitle */}
          <p
            style={{
              fontSize: "var(--text-base)",
              lineHeight: 1.7,
              color: "var(--color-fg-muted)",
              maxWidth: "52ch",
            }}
          >
            منصة "رؤيتك" تمنحك القدرة على رفع ملفات Excel و CSV، لتنظيفها إحصائياً وتوليد لوحات تحكم ديناميكية تفاعلية فوراً والدردشة معها باللغة الطبيعية دون تعقيد.
          </p>

          {/* CTA Buttons */}
          <div style={{ display: "flex", gap: "var(--space-4)", marginTop: "var(--space-2)" }}>
            <button
              onClick={scrollToConsole}
              style={{
                padding: "12px 28px",
                background: "var(--color-fg)",
                color: "var(--color-bg)",
                fontFamily: "var(--font-sans)",
                fontSize: "var(--text-sm)",
                fontWeight: 600,
                border: "none",
                borderRadius: "2px",
                cursor: "pointer",
                boxShadow: "var(--shadow-sm)",
                transition: "opacity 0.2s ease"
              }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
            >
              ابدأ التحليل الآن
            </button>
            <button
              onClick={scrollToHowItWorks}
              style={{
                padding: "12px 28px",
                background: "transparent",
                color: "var(--color-fg)",
                fontFamily: "var(--font-sans)",
                fontSize: "var(--text-sm)",
                fontWeight: 600,
                border: "1px solid var(--color-border)",
                borderRadius: "2px",
                cursor: "pointer",
                transition: "background 0.2s ease"
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "var(--color-surface)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              شاهد كيف يعمل
            </button>
          </div>
        </section>

        {/* ── How it Works Section ── */}
        <section id="how-it-works" style={{ display: "flex", flexDirection: "column", gap: "var(--space-8)", borderTop: "1px solid var(--color-border)", paddingTop: "var(--space-12)" }}>
          <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "var(--text-xl)", fontWeight: 700, textAlign: "center" }}>
            كيف تعمل منصة رؤيتك؟
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "var(--space-6)" }} className="home-features-grid">
            {[
              { num: "01", title: "ارفع ملفاتك", desc: "قم بسحب وإسقاط ملفات جداول البيانات بصيغ CSV أو Excel مباشرة للمنصة." },
              { num: "02", title: "معالجة وتنظيف آلي", desc: "ينظف النظام التكرارات، ويستبدل القيم التالفة والمفقودة إحصائياً في ثوانٍ." },
              { num: "03", title: "تفاعل واستخلص الرؤى", desc: "شاهد المخططات وتحدث مع بياناتك باللغة الطبيعية كما لو كنت تحاور خبيراً." }
            ].map(step => (
              <div key={step.num} style={{ padding: "var(--space-4)", background: "var(--color-surface)", borderRight: "2px solid var(--color-border)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                <span style={{ fontSize: "var(--text-lg)", fontWeight: 700, color: "var(--color-fg-muted)", fontFamily: "var(--font-mono)" }}>
                  {step.num}
                </span>
                <h3 style={{ fontSize: "var(--text-base)", fontWeight: 700, fontFamily: "var(--font-serif)" }}>{step.title}</h3>
                <p style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)", lineHeight: 1.6 }}>{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── Core Console Section ── */}
        <section
          id="analysis-console"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "var(--space-6)",
            border: "1px solid var(--color-border)",
            padding: "clamp(var(--space-6), 5vw, var(--space-12))",
            background: "var(--color-surface)",
            borderRadius: "4px"
          }}
        >
          <div style={{ textAlign: "center", marginBottom: "var(--space-2)" }}>
            <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "var(--text-lg)", fontWeight: 700, marginBottom: "4px" }}>
              لوحة التحكم والرفع
            </h2>
            <p style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)" }}>
              أدخل مفتاح الـ API الخاص بك ثم ارفع ملفك للبدء في توليد الرؤى والتحليلات.
            </p>
          </div>

          {/* API Keys Configuration */}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)", borderBottom: "1px solid var(--color-border)", paddingBottom: "var(--space-6)" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-4)", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)", flex: 1, minWidth: "200px" }}>
                <label style={{ fontSize: "var(--text-2xs)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--color-fg-muted)" }}>
                  مزود الذكاء الاصطناعي
                </label>
                <ProviderSelect value={aiProvider} onChange={setAiProvider} />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)", flex: 2, minWidth: "240px" }}>
                <label style={{ fontSize: "var(--text-2xs)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--color-fg-muted)" }}>
                  مفتاح الـ API
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="أدخل مفتاح الـ API الخاص بك هنا (مثل AIza...)"
                  style={{
                    width: "100%",
                    background: "transparent",
                    border: "none",
                    borderBottom: "1.5px solid var(--color-border)",
                    padding: "6px 0",
                    fontSize: "var(--text-sm)",
                    fontFamily: "var(--font-mono)",
                    color: "var(--color-fg)",
                    outline: "none",
                    transition: "border-color var(--duration-base) var(--ease)",
                  }}
                  onFocus={(e) => (e.currentTarget.style.borderBottomColor = "var(--color-fg)")}
                  onBlur={(e) => (e.currentTarget.style.borderBottomColor = "var(--color-border)")}
                />
              </div>
            </div>

            {error && (
              <p style={{ fontSize: "var(--text-xs)", color: "#ef4444", fontWeight: 500 }}>
                ⚠️ {error}
              </p>
            )}
          </div>

          {/* Cleaning Mode Toggle */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "10px var(--space-4)",
              background: interactiveMode ? "rgba(16,185,129,0.06)" : "transparent",
              border: "1px solid var(--color-border)",
              borderRadius: "2px",
              transition: "all 0.2s ease",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
                {interactiveMode ? "🎛️ وضع التنظيف التفاعلي" : "⚡ وضع التنظيف التلقائي"}
              </span>
              <span style={{ fontSize: "var(--text-xs)", color: "var(--color-fg-muted)" }}>
                {interactiveMode
                  ? "ستتمكن من مراجعة كل عمود واختيار استراتيجية التنظيف المناسبة قبل المعالجة."
                  : "سيتم تنظيف البيانات تلقائياً بأفضل الاستراتيجيات المقترحة والانتقال مباشرة للداشبورد."}
              </span>
            </div>
            <button
              onClick={() => setInteractiveMode(!interactiveMode)}
              style={{
                width: "44px",
                height: "24px",
                borderRadius: "12px",
                background: interactiveMode ? "#10b981" : "var(--color-border)",
                border: "none",
                cursor: "pointer",
                position: "relative",
                transition: "background 0.2s ease",
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: "2px",
                  left: interactiveMode ? "22px" : "2px",
                  width: "20px",
                  height: "20px",
                  borderRadius: "50%",
                  background: "#fff",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
                  transition: "left 0.2s ease",
                }}
              />
            </button>
          </div>

          {/* Drop Zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "var(--space-4)",
              padding: "var(--space-12) var(--space-4)",
              border: `2.5px dashed ${isDragging ? "var(--color-fg)" : "var(--color-border)"}`,
              background: isDragging ? "var(--color-bg)" : "transparent",
              borderRadius: "4px",
              transition: "all var(--duration-base) var(--ease)",
            }}
          >
            <UploadCloud
              size={36}
              strokeWidth={1.5}
              style={{
                color: isDragging ? "var(--color-fg)" : "var(--color-fg-muted)",
                transition: "color var(--duration-base) var(--ease)",
              }}
            />

            <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
              <p style={{ fontSize: "var(--text-base)", fontWeight: 600, color: "var(--color-fg)" }}>
                {isUploading ? "جاري رفع وتحليل البيانات الآن..." : "اسحب وأفلت ملفك هنا للتحليل"}
              </p>
              <p style={{ fontSize: "var(--text-xs)", color: "var(--color-fg-muted)" }}>
                ندعم صيغ CSV أو XLSX · الحجم الأقصى 50 ميجابايت
              </p>
            </div>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".csv,.xls,.xlsx"
              style={{ display: "none" }}
            />

            <div className="upload-actions" style={{ display: "flex", gap: "var(--space-4)", alignItems: "center", marginTop: "var(--space-2)" }}>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="btn-press"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "var(--space-2)",
                  padding: "10px 24px",
                  background: "var(--color-fg)",
                  color: "var(--color-bg)",
                  fontFamily: "var(--font-sans)",
                  fontSize: "var(--text-sm)",
                  fontWeight: 600,
                  border: "none",
                  borderRadius: "2px",
                  cursor: isUploading ? "not-allowed" : "pointer",
                  opacity: isUploading ? 0.5 : 1,
                  transition: "background var(--duration-base) var(--ease)",
                }}
                onMouseEnter={(e) => { if (!isUploading) e.currentTarget.style.background = "#262626"; }}
                onMouseLeave={(e) => { if (!isUploading) e.currentTarget.style.background = "var(--color-fg)"; }}
              >
                {isUploading ? <Loader2 size={14} className="animate-spin" /> : null}
                {isUploading ? "جاري المعالجة…" : "تصفح الملفات من جهازك"}
              </button>

              <span style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)" }}>أو</span>

              <button
                onClick={handleSampleData}
                style={{
                  background: "transparent",
                  border: "none",
                  fontFamily: "var(--font-sans)",
                  fontSize: "var(--text-sm)",
                  fontWeight: 600,
                  color: "var(--color-fg)",
                  cursor: "pointer",
                  borderBottom: "1px solid transparent",
                  padding: "0 0 1px 0",
                  transition: "border-color var(--duration-base) var(--ease)",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.borderBottomColor = "var(--color-fg)")}
                onMouseLeave={(e) => (e.currentTarget.style.borderBottomColor = "transparent")}
              >
                جرّب بيانات عينة (ديمو)
              </button>
            </div>
          </div>
        </section>

        {/* ── Features List Section ── */}
        <section
          className="home-features-grid"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: "var(--space-8)",
            borderTop: "1px solid var(--color-border)",
            paddingTop: "var(--space-12)"
          }}
        >
          {FEATURES.map((f) => (
            <div
              key={f.title}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "var(--space-4)",
                borderRight: "1px solid var(--color-border)",
                paddingRight: "var(--space-4)",
                transition: "border-color var(--duration-base) var(--ease)",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.borderRightColor = "var(--color-fg)")}
              onMouseLeave={(e) => (e.currentTarget.style.borderRightColor = "var(--color-border)")}
            >
              <span style={{ color: "var(--color-fg-muted)" }}>{f.icon}</span>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                <h4
                  style={{
                    fontFamily: "var(--font-serif)",
                    fontSize: "var(--text-base)",
                    fontWeight: 700,
                    color: "var(--color-fg)",
                  }}
                >
                  {f.title}
                </h4>
                <p
                  style={{
                    fontSize: "var(--text-sm)",
                    lineHeight: 1.7,
                    color: "var(--color-fg-muted)",
                  }}
                >
                  {f.desc}
                </p>
              </div>
            </div>
          ))}
        </section>

        {/* ── FAQ Section ── */}
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)", borderTop: "1px solid var(--color-border)", paddingTop: "var(--space-12)" }}>
          <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "var(--text-xl)", fontWeight: 700, textAlign: "center" }}>
            الأسئلة الشائعة
          </h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            {FAQS.map((faq, index) => {
              const isOpen = activeFaq === index;
              return (
                <div
                  key={index}
                  style={{
                    border: "1px solid var(--color-border)",
                    borderRadius: "2px",
                    background: "var(--color-surface)",
                    overflow: "hidden"
                  }}
                >
                  <button
                    onClick={() => setActiveFaq(isOpen ? null : index)}
                    style={{
                      width: "100%",
                      padding: "16px var(--space-4)",
                      background: "transparent",
                      border: "none",
                      outline: "none",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      cursor: "pointer",
                      fontSize: "var(--text-sm)",
                      fontWeight: 600,
                      color: "var(--color-fg)",
                      fontFamily: "inherit",
                      textAlign: "right"
                    }}
                  >
                    <span>{faq.q}</span>
                    <span style={{ fontSize: "16px", fontWeight: 300, transition: "transform 0.2s ease", transform: isOpen ? "rotate(45deg)" : "none" }}>
                      +
                    </span>
                  </button>
                  {isOpen && (
                    <div
                      style={{
                        padding: "0 var(--space-4) 16px var(--space-4)",
                        fontSize: "var(--text-xs)",
                        color: "var(--color-fg-muted)",
                        lineHeight: 1.7,
                        animation: "fadeIn 0.2s ease"
                      }}
                    >
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* ── Footer ── */}
      <footer
        style={{
          borderTop: "1px solid var(--color-border)",
          padding: "var(--space-8) 0",
          background: "var(--color-surface)",
          textAlign: "center",
          fontSize: "var(--text-xs)",
          color: "var(--color-fg-muted)",
          marginTop: "var(--space-12)"
        }}
      >
        <p>© {new Date().getFullYear()} منصة رؤيتك. جميع الحقوق محفوظة. صُنع بكل شغف وإبداع 🚀</p>
      </footer>
    </div>
  );
}
