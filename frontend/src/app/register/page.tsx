"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../context/AuthContext";
import { Mail, Lock, Loader2, ArrowLeft, BarChart3, Shield } from "lucide-react";
import { ThemeToggle } from "../components/ThemeToggle";

export default function RegisterPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { login } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      
      const registerRes = await fetch(`${apiUrl}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const registerData = await registerRes.json();

      if (!registerRes.ok) {
        const errorMsg = Array.isArray(registerData.detail)
          ? registerData.detail[0].msg
          : registerData.detail || "حدث خطأ أثناء التسجيل";
        setError(errorMsg);
        setLoading(false);
        return;
      }

      const formData = new URLSearchParams();
      formData.append("username", email);
      formData.append("password", password);

      const loginRes = await fetch(`${apiUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString(),
      });

      const loginData = await loginRes.json();

      if (loginRes.ok) {
        login(loginData.access_token);
      } else {
        router.push("/login");
      }
    } catch (err) {
      setError("لا يمكن الاتصال بالخادم. يرجى المحاولة لاحقاً.");
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        display: "flex",
        minHeight: "100vh",
        background: "var(--color-bg)",
        color: "var(--color-fg)",
        fontFamily: "var(--font-sans)",
      }}
    >
      {/* ── Right Side: Branding (Hidden on mobile) ── */}
      <div
        className="hidden md:flex"
        style={{
          flex: 1,
          borderLeft: "1px solid var(--color-border)",
          padding: "var(--space-12)",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "var(--color-surface)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <Link
          href="/"
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "var(--text-xl)",
            fontWeight: 700,
            textDecoration: "none",
            color: "var(--color-fg)",
            zIndex: 10,
          }}
        >
          رؤيتك
        </Link>
        
        <div style={{ maxWidth: "480px", zIndex: 10 }}>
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
              marginBottom: "var(--space-6)",
            }}
          >
            <BarChart3 size={12} strokeWidth={2.5} />
            تحليل بلا حدود
          </span>
          <h1
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "clamp(2rem, 4vw, 3rem)",
              fontWeight: 700,
              lineHeight: 1.1,
              letterSpacing: "-0.02em",
              color: "var(--color-fg)",
              marginBottom: "var(--space-6)",
            }}
          >
            "خطوة واحدة تفصلك عن امتلاك رؤية لا مثيل لها."
          </h1>
          <p
            style={{
              fontSize: "var(--text-base)",
              lineHeight: 1.7,
              color: "var(--color-fg-muted)",
            }}
          >
            أنشئ حسابك الآن وانضم إلى منصة رؤيتك. قم برفع بياناتك، احصل على تحليلات فورية بفضل الذكاء الاصطناعي، واصنع قرارات مبنية على المعرفة وليس التخمين.
          </p>
        </div>
        
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--space-2)",
            color: "var(--color-fg-muted)",
            fontSize: "var(--text-xs)",
            zIndex: 10,
          }}
        >
          <Shield size={14} /> الخصوصية في صميم تصميمنا
        </div>

        {/* Decorative background element */}
        <div
          style={{
            position: "absolute",
            top: "-10%",
            right: "-10%",
            width: "60%",
            height: "60%",
            background: "var(--color-fg)",
            opacity: 0.02,
            borderRadius: "50%",
            filter: "blur(80px)",
          }}
        />
      </div>

      {/* ── Left Side: Form ── */}
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "var(--space-6)",
          position: "relative",
        }}
      >
        <div style={{ position: "absolute", top: "var(--space-6)", left: "var(--space-6)" }}>
          <ThemeToggle />
        </div>
        <div className="md:hidden" style={{ position: "absolute", top: "var(--space-6)", right: "var(--space-6)" }}>
          <Link
            href="/"
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "var(--text-lg)",
              fontWeight: 700,
              textDecoration: "none",
              color: "var(--color-fg)",
            }}
          >
            رؤيتك
          </Link>
        </div>

        <div
          className="animate-fade-in-up"
          style={{
            width: "100%",
            maxWidth: "360px",
            display: "flex",
            flexDirection: "column",
            gap: "var(--space-8)",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
            <h2
              style={{
                fontFamily: "var(--font-serif)",
                fontSize: "var(--text-2xl)",
                fontWeight: 700,
                color: "var(--color-fg)",
                letterSpacing: "-0.02em",
              }}
            >
              إنشاء حساب جديد
            </h2>
            <p style={{ color: "var(--color-fg-muted)", fontSize: "var(--text-sm)" }}>
              أهلاً بك في منصتك الاستراتيجية.
            </p>
          </div>

          {error && (
            <div
              className="animate-fade-in"
              style={{
                padding: "var(--space-3)",
                background: "transparent",
                borderLeft: "2px solid var(--color-danger)",
                color: "var(--color-danger)",
                fontSize: "var(--text-sm)",
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
              <label
                style={{
                  fontSize: "var(--text-2xs)",
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.12em",
                  color: "var(--color-fg-muted)",
                }}
              >
                البريد الإلكتروني
              </label>
              <div style={{ position: "relative" }}>
                <Mail
                  size={16}
                  style={{
                    position: "absolute",
                    right: "0",
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--color-fg-muted)",
                  }}
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  dir="ltr"
                  style={{
                    width: "100%",
                    background: "transparent",
                    border: "none",
                    borderBottom: "1px solid var(--color-border)",
                    padding: "8px 24px 8px 0",
                    fontSize: "var(--text-sm)",
                    color: "var(--color-fg)",
                    fontFamily: "var(--font-mono)",
                    outline: "none",
                    transition: "border-color var(--duration-base) var(--ease)",
                  }}
                  onFocus={(e) => ((e.currentTarget as HTMLElement).style.borderBottomColor = "var(--color-fg)")}
                  onBlur={(e) => ((e.currentTarget as HTMLElement).style.borderBottomColor = "var(--color-border)")}
                />
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
              <label
                style={{
                  fontSize: "var(--text-2xs)",
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.12em",
                  color: "var(--color-fg-muted)",
                }}
              >
                كلمة المرور
              </label>
              <div style={{ position: "relative" }}>
                <Lock
                  size={16}
                  style={{
                    position: "absolute",
                    right: "0",
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--color-fg-muted)",
                  }}
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  dir="ltr"
                  style={{
                    width: "100%",
                    background: "transparent",
                    border: "none",
                    borderBottom: "1px solid var(--color-border)",
                    padding: "8px 24px 8px 0",
                    fontSize: "var(--text-sm)",
                    color: "var(--color-fg)",
                    fontFamily: "var(--font-mono)",
                    outline: "none",
                    transition: "border-color var(--duration-base) var(--ease)",
                  }}
                  onFocus={(e) => ((e.currentTarget as HTMLElement).style.borderBottomColor = "var(--color-fg)")}
                  onBlur={(e) => ((e.currentTarget as HTMLElement).style.borderBottomColor = "var(--color-border)")}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                marginTop: "var(--space-2)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "var(--space-2)",
                padding: "12px 24px",
                background: "var(--color-fg)",
                color: "var(--color-bg)",
                fontFamily: "var(--font-sans)",
                fontSize: "var(--text-sm)",
                fontWeight: 500,
                border: "none",
                cursor: loading ? "not-allowed" : "pointer",
                opacity: loading ? 0.7 : 1,
                transition: "background var(--duration-base) var(--ease)",
              }}
              onMouseEnter={(e) => { if (!loading) (e.currentTarget as HTMLElement).style.background = "#262626"; }}
              onMouseLeave={(e) => { if (!loading) (e.currentTarget as HTMLElement).style.background = "var(--color-fg)"; }}
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : "إنشاء الحساب"}
              {!loading && <ArrowLeft size={16} />}
            </button>
          </form>

          <div style={{ marginTop: "var(--space-2)" }}>
            <span style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)" }}>لديك حساب بالفعل؟ </span>
            <Link
              href="/login"
              style={{
                fontSize: "var(--text-sm)",
                fontWeight: 600,
                color: "var(--color-fg)",
                textDecoration: "none",
                borderBottom: "1px solid var(--color-fg)",
                paddingBottom: "1px",
                transition: "color var(--duration-base) var(--ease)",
              }}
              onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = "var(--color-fg-muted)")}
              onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = "var(--color-fg)")}
            >
              تسجيل الدخول
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
