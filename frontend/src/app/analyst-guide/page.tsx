"use client";

import { useState } from "react";
import { Sidebar } from "../components/Sidebar";
import { TopBar } from "../components/TopBar";
import {
  BookOpen, Upload, Wand2, BarChart3, Brain, FileSpreadsheet,
  ChevronLeft, Lightbulb, ShieldCheck, Zap, MessageSquare
} from "lucide-react";

interface GuideSection {
  id: string;
  icon: React.ReactNode;
  title: string;
  content: string[];
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: "upload",
    icon: <Upload size={16} />,
    title: "رفع البيانات",
    content: [
      "ادعم ملفات CSV و Excel (xlsx/xls) حتى 50 ميجابايت.",
      "تأكد من أن الصف الأول يحتوي على أسماء الأعمدة لتسهيل التعرف عليها.",
      "البيانات العربية والإنجليزية مدعومة بالكامل وبدون مشاكل في الترميز (Encoding).",
      "لا يوجد حد لعدد الصفوف، النظام يعالج الملفات الضخمة عبر تقسيمها (Chunking) للحفاظ على سرعة الاستجابة.",
      "تلميح: حاول إزالة أي نصوص أو عناوين ديكورية فوق الجدول في ملف الـ Excel قبل رفعه."
    ],
  },
  {
    id: "cleaning",
    icon: <Wand2 size={16} />,
    title: "التنظيف التلقائي",
    content: [
      "يقوم النظام باكتشاف القيم المفقودة (Null/NaN) ويعالجها تلقائياً باستخدام المتوسط (Median) للأرقام والمنوال (Mode) للنصوص.",
      "يزيل الصفوف المكررة تماماً لتجنب التكرار في الحسابات.",
      "يوحّد تنسيقات المسافات في النصوص (إزالة المسافات الزائدة في البداية والنهاية).",
      "يعرض مؤشر 'جودة البيانات' ليوضح النسبة المئوية للبيانات السليمة بعد المعالجة.",
      "ملاحظة: إذا تجاوزت نسبة الفراغ في أي عمود 50%، يتم تجاهل العمود بالكامل لأنه يعتبر غير مفيد إحصائياً."
    ],
  },
  {
    id: "analysis",
    icon: <Brain size={16} />,
    title: "التحليل بالذكاء الاصطناعي",
    content: [
      "يستخدم النظام أحدث نماذج Google Gemini (2.5 Flash) لتحليل هيكل بياناتك.",
      "يقترح مؤشرات أداء (KPIs) مخصصة تناسب نوع بياناتك (طبية، مالية، مبيعات، وغيرها).",
      "يكتشف الاتجاهات والأنماط المخفية التي قد يصعب ملاحظتها يدوياً.",
      "نظام 'BYOK': نستخدم مفتاح الـ API الخاص بك لضمان الخصوصية القصوى وعدم الاحتفاظ بالبيانات في سيرفراتنا."
    ],
  },
  {
    id: "chatbot",
    icon: <MessageSquare size={16} />,
    title: "المحادثة الذكية (Chatbot)",
    content: [
      "يمكنك التحدث مباشرة مع بياناتك عبر صفحة 'المحادثة الذكية'.",
      "اسأل الشات بوت عن أعلى القيم، أو أسباب انخفاض مؤشر معين، وسيجيبك بناءً على إحصائيات بياناتك.",
      "يحتفظ الشات بوت بسياق المحادثة لتمكينك من طرح أسئلة متسلسلة (Follow-up questions).",
      "تلميح: اطلب من البوت 'اقتراح خطة عمل' أو 'صياغة تقرير تنفيذي' بناءً على الأرقام الحالية."
    ],
  },
  {
    id: "dashboard",
    icon: <BarChart3 size={16} />,
    title: "لوحة القيادة 360°",
    content: [
      "تعرض منظوراً شاملاً (360°) لبياناتك، حيث كل المعلومات الهامة موجودة في شاشة واحدة.",
      "بطاقات KPI تتضمن خطوط بيانية مصغّرة (Sparklines) لمعرفة الاتجاه العام بلمحة سريعة.",
      "مخطط رادار لتقييم جودة وتوزيع البيانات عبر أبعاد متعددة بصرياً.",
      "اللوحة ديناميكية وتتكيف مع عدد المؤشرات التي يولدها الذكاء الاصطناعي."
    ],
  },
  {
    id: "export",
    icon: <FileSpreadsheet size={16} />,
    title: "التصدير والمشاركة",
    content: [
      "صدّر لوحة القيادة كصورة PNG عالية الجودة.",
      "حمّل البيانات المُنظّفة كملف CSV.",
      "شارك الرابط مع فريقك (قريباً).",
    ],
  },
];

const GLOSSARY = [
  { term: "KPI", definition: "مؤشر الأداء الرئيسي — قيمة قابلة للقياس توضح مدى تحقيق الأهداف." },
  { term: "Sparkline", definition: "رسم بياني مصغّر يُعرض داخل بطاقة لإظهار الاتجاه بسرعة." },
  { term: "Radar Chart", definition: "مخطط رادار يعرض عدة أبعاد على محاور متعددة لرؤية شاملة." },
  { term: "Outlier", definition: "قيمة شاذة تبتعد بشكل كبير عن باقي البيانات." },
  { term: "Data Quality", definition: "مقياس لصحة واكتمال ودقة البيانات كنسبة مئوية." },
  { term: "Churn Rate", definition: "معدل الاستنزاف — نسبة العملاء الذين يتوقفون عن استخدام المنتج." },
  { term: "Data Cleaning", definition: "تنظيف البيانات — معالجة البيانات لإزالة الأخطاء، القيم المفقودة، والتكرارات." },
  { term: "Predictive Analysis", definition: "التحليل التنبؤي — استخدام البيانات التاريخية لتوقع الأحداث أو الاتجاهات المستقبلية." },
  { term: "Median", definition: "الوسيط — القيمة التي تتوسط مجموعة البيانات عند ترتيبها، ويُستخدم لتجنب تأثير القيم الشاذة." },
  { term: "Mode", definition: "المنوال — القيمة الأكثر تكراراً في مجموعة البيانات، ويستخدم غالباً لملء البيانات النصية المفقودة." },
  { term: "Missing Values", definition: "القيم المفقودة — الخلايا الفارغة في ملفك والتي نعالجها آلياً قبل التحليل." },
  { term: "ROI", definition: "العائد على الاستثمار — مقياس لربحية استثمار معين مقارنة بتكلفته." },
  { term: "CSV", definition: "تنسيق ملف بسيط جداً (قيم مفصولة بفواصل) ومثالي لنقل وتخزين البيانات الجدولية." },
  { term: "Chunking", definition: "التقسيم — تقنية برمجية لقراءة الملفات الضخمة جزءاً بجزء لعدم استهلاك ذاكرة النظام." },
];

export default function AnalystGuidePage() {
  const [activeSection, setActiveSection] = useState<string>("upload");

  const currentSection = GUIDE_SECTIONS.find((s) => s.id === activeSection) ?? GUIDE_SECTIONS[0];

  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        overflow: "hidden",
        background: "var(--color-bg)",
        color: "var(--color-fg)",
        fontFamily: "var(--font-sans)",
      }}
    >
      <Sidebar />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <TopBar />
        <main style={{ flex: 1, overflowY: "auto", padding: "var(--space-8)" }}>
          <div
            style={{
              maxWidth: "1200px",
              margin: "0 auto",
              display: "flex",
              flexDirection: "column",
              gap: "var(--space-12)",
            }}
          >
            {/* Page Header */}
            <div style={{ borderBottom: "1px solid var(--color-border)", paddingBottom: "var(--space-4)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", marginBottom: "var(--space-2)" }}>
                <BookOpen size={20} />
                <h1
                  style={{
                    fontFamily: "var(--font-serif)",
                    fontSize: "var(--text-2xl)",
                    fontWeight: 700,
                    lineHeight: 1.2,
                  }}
                >
                  دليل المحلل
                </h1>
              </div>
              <p style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)" }}>
                دليلك التفاعلي الشامل لاستخدام منصة رؤيتك وتحقيق أقصى استفادة من بياناتك.
              </p>
            </div>

            {/* Main Content: Sidebar + Detail */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "240px 1fr",
                gap: "var(--space-8)",
              }}
            >
              {/* Guide Navigation */}
              <nav
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "2px",
                  borderLeft: "1px solid var(--color-border)",
                  paddingLeft: "var(--space-4)",
                }}
              >
                {GUIDE_SECTIONS.map((section) => {
                  const isActive = section.id === activeSection;
                  return (
                    <button
                      key={section.id}
                      onClick={() => setActiveSection(section.id)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "var(--space-3)",
                        padding: "var(--space-3) var(--space-3)",
                        background: "transparent",
                        border: "none",
                        borderRight: isActive ? "2px solid var(--color-fg)" : "2px solid transparent",
                        color: isActive ? "var(--color-fg)" : "var(--color-fg-muted)",
                        fontWeight: isActive ? 600 : 400,
                        fontSize: "var(--text-sm)",
                        cursor: "pointer",
                        fontFamily: "var(--font-sans)",
                        textAlign: "right",
                        transition: "all 0.15s var(--ease)",
                      }}
                    >
                      {section.icon}
                      {section.title}
                    </button>
                  );
                })}
              </nav>

              {/* Detail Panel */}
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-8)" }}>
                <div
                  style={{
                    borderRight: "2px solid var(--color-fg)",
                    paddingRight: "var(--space-6)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "var(--space-6)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
                    {currentSection.icon}
                    <h2
                      style={{
                        fontFamily: "var(--font-serif)",
                        fontSize: "var(--text-xl)",
                        fontWeight: 700,
                      }}
                    >
                      {currentSection.title}
                    </h2>
                  </div>

                  <ul
                    style={{
                      listStyle: "none",
                      display: "flex",
                      flexDirection: "column",
                      gap: "var(--space-3)",
                    }}
                  >
                    {currentSection.content.map((item, i) => (
                      <li
                        key={i}
                        style={{
                          fontSize: "var(--text-sm)",
                          lineHeight: 1.8,
                          color: "var(--color-fg)",
                          display: "flex",
                          gap: "var(--space-3)",
                          alignItems: "flex-start",
                        }}
                      >
                        <span style={{ color: "var(--color-fg-muted)", flexShrink: 0, marginTop: "2px" }}>
                          <ChevronLeft size={14} />
                        </span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Tips */}
                <div
                  style={{
                    padding: "var(--space-6)",
                    background: "var(--color-surface)",
                    border: "1px solid var(--color-border)",
                    display: "flex",
                    gap: "var(--space-4)",
                    alignItems: "flex-start",
                  }}
                >
                  <Lightbulb size={16} style={{ color: "#f59e0b", flexShrink: 0, marginTop: "2px" }} />
                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                    <span style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>نصيحة احترافية</span>
                    <p style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)", lineHeight: 1.7 }}>
                      للحصول على أفضل النتائج، تأكد من أن ملف بياناتك يحتوي على أسماء أعمدة واضحة وأن البيانات متسقة التنسيق. كلما كانت البيانات أنظف، كانت الرؤى أدق.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Glossary */}
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
              <h2
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: "var(--text-xl)",
                  fontWeight: 700,
                  borderBottom: "1px solid var(--color-border)",
                  paddingBottom: "var(--space-4)",
                }}
              >
                قاموس المصطلحات
              </h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "var(--space-4)" }}>
                {GLOSSARY.map((item) => (
                  <div
                    key={item.term}
                    style={{
                      padding: "var(--space-4)",
                      borderBottom: "1px solid var(--color-border)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "var(--space-1)",
                    }}
                  >
                    <span
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: "var(--text-sm)",
                        fontWeight: 600,
                        color: "var(--color-fg)",
                      }}
                    >
                      {item.term}
                    </span>
                    <span style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)", lineHeight: 1.6 }}>
                      {item.definition}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Security Note */}
            <div
              style={{
                padding: "var(--space-6)",
                border: "1px solid var(--color-border)",
                display: "flex",
                gap: "var(--space-4)",
                alignItems: "flex-start",
              }}
            >
              <ShieldCheck size={18} style={{ color: "#10b981", flexShrink: 0, marginTop: "2px" }} />
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                <span style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>أمان بياناتك</span>
                <p style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)", lineHeight: 1.7 }}>
                  بياناتك تبقى على جهازك ولا تُخزّن على أي خادم خارجي. مفتاح API الخاص بك يُحفظ محلياً فقط في متصفحك. نستخدم اتصالاً آمناً لمعالجة البيانات ونحذف الملفات المؤقتة فور اكتمال التحليل.
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
