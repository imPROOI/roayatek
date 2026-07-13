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

export default function Home() {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [apiKey, setApiKey] = useState("");
  const [aiProvider, setAiProvider] = useState("gemini");
  const [error, setError] = useState<string | null>(null);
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
    if (e.dataTransfer.files?.[0]) await uploadFile(e.dataTransfer.files[0]);
  };
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!apiKey.trim()) { setError("أدخل مفتاح API أولاً."); return; }
    if (e.target.files?.[0]) await uploadFile(e.target.files[0]);
  };

  const uploadFile = async (file: File) => {
    setError(null);
    setIsUploading(true);
    localStorage.setItem("userApiKey", apiKey);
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
        localStorage.setItem("dataSummary", JSON.stringify(data.summary));
        if (data.ai_insights) localStorage.setItem("aiInsights", JSON.stringify(data.ai_insights));
        if (data.chart_data) localStorage.setItem("chartData", JSON.stringify(data.chart_data));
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
    localStorage.setItem("aiInsights", JSON.stringify(SAMPLE_INSIGHTS));
    localStorage.setItem("dataSummary", JSON.stringify({ rows: 420, columns: 9, source: "sample" }));
    router.push("/dashboard");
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

      <main
        style={{
          maxWidth: "720px",
          margin: "0 auto",
          padding: "clamp(var(--space-12), 8vw, var(--space-24)) clamp(var(--space-4), 4vw, var(--space-6))",
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-16)",
        }}
      >
        {/* ── Hero ── */}
        <section className="home-hero" style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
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
            ديمقراطية البيانات
          </span>

          {/* Headline */}
          <h1
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "clamp(2.5rem, 6vw, 3.75rem)",
              fontWeight: 700,
              lineHeight: 0.95,
              letterSpacing: "-0.03em",
              color: "var(--color-fg)",
              maxWidth: "14ch",
            }}
          >
            حوّل بياناتك الخام إلى ذكاء حقيقي.
          </h1>

          {/* Subtitle */}
          <p
            style={{
              fontSize: "var(--text-base)",
              lineHeight: 1.7,
              color: "var(--color-fg-muted)",
              maxWidth: "48ch",
            }}
          >
            اسحب وأفلت ملف CSV أو Excel. يقوم الذكاء الاصطناعي بتنظيفها وتحليلها وإنشاء لوحة تحكم — بدون كتابة سطر كود واحد.
          </p>
        </section>

        {/* ── Upload Zone ── */}
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          {/* API Key */}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <label
                  style={{
                    fontSize: "var(--text-2xs)",
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: "0.12em",
                    color: "var(--color-fg-muted)",
                  }}
                >
                  مزود الذكاء الاصطناعي
                </label>
                <ProviderSelect value={aiProvider} onChange={setAiProvider} />
              </div>

              <label
                style={{
                  fontSize: "var(--text-2xs)",
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.12em",
                  color: "var(--color-fg-muted)",
                  marginTop: "var(--space-2)"
                }}
              >
                مفتاح API
              </label>
              <input
                type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="AIza…"
              style={{
                width: "100%",
                background: "transparent",
                border: "none",
                borderBottom: "1px solid var(--color-border)",
                padding: "var(--space-2) 0",
                fontSize: "var(--text-sm)",
                fontFamily: "var(--font-mono)",
                color: "var(--color-fg)",
                outline: "none",
                transition: "border-color var(--duration-base) var(--ease)",
              }}
              onFocus={(e) => ((e.currentTarget as HTMLElement).style.borderBottomColor = "var(--color-fg)")}
              onBlur={(e) => ((e.currentTarget as HTMLElement).style.borderBottomColor = "var(--color-border)")}
            />
            {error && (
              <p
                style={{
                  fontSize: "var(--text-xs)",
                  color: "#ef4444",
                  marginTop: "var(--space-1)",
                }}
              >
                {error}
              </p>
            )}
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
              padding: "var(--space-16) var(--space-8)",
              border: `1px dashed ${isDragging ? "var(--color-fg)" : "var(--color-border)"}`,
              background: isDragging ? "#fafafa" : "transparent",
              transition: "border-color var(--duration-base) var(--ease), background var(--duration-base) var(--ease)",
            }}
          >
            <UploadCloud
              size={28}
              strokeWidth={1.5}
              style={{
                color: isDragging ? "var(--color-fg)" : "var(--color-fg-muted)",
                transition: "color var(--duration-base) var(--ease)",
              }}
            />

            <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
              <p
                style={{
                  fontSize: "var(--text-base)",
                  fontWeight: 500,
                  color: "var(--color-fg)",
                }}
              >
                {isUploading ? "جاري الرفع والتحليل…" : "اسحب وأفلت بياناتك هنا"}
              </p>
              <p style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)" }}>
                .csv أو .xlsx · حتى 50 ميجابايت
              </p>
            </div>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".csv,.xls,.xlsx"
              style={{ display: "none" }}
            />

            <div className="upload-actions" style={{ display: "flex", gap: "var(--space-4)", alignItems: "center" }}>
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
                  fontWeight: 500,
                  border: "none",
                  borderRadius: "2px",
                  cursor: isUploading ? "not-allowed" : "pointer",
                  opacity: isUploading ? 0.5 : 1,
                  transition: "background var(--duration-base) var(--ease)",
                }}
                onMouseEnter={(e) => { if (!isUploading) (e.currentTarget as HTMLElement).style.background = "#262626"; }}
                onMouseLeave={(e) => { if (!isUploading) (e.currentTarget as HTMLElement).style.background = "var(--color-fg)"; }}
              >
                {isUploading ? <Loader2 size={14} className="animate-spin" /> : null}
                {isUploading ? "جاري المعالجة…" : "تصفح الملفات"}
              </button>

              <span style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)" }}>أو</span>

              <button
                onClick={handleSampleData}
                style={{
                  background: "transparent",
                  border: "none",
                  fontFamily: "var(--font-sans)",
                  fontSize: "var(--text-sm)",
                  fontWeight: 500,
                  color: "var(--color-fg)",
                  cursor: "pointer",
                  borderBottom: "1px solid transparent",
                  padding: "0 0 1px 0",
                  transition: "border-color var(--duration-base) var(--ease)",
                }}
                onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.borderBottomColor = "var(--color-fg)")}
                onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.borderBottomColor = "transparent")}
              >
                جرّب عينة بيانات
              </button>
            </div>
          </div>
        </section>

        {/* ── Features ── */}
        <section
          className="home-features-grid"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: "var(--space-8)",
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
              onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.borderRightColor = "var(--color-fg)")}
              onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.borderRightColor = "var(--color-border)")}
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
      </main>
    </div>
  );
}
