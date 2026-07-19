"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../context/AuthContext";
import { Mail, Lock, Loader2, ArrowLeft, Zap, Shield } from "lucide-react";
import { ThemeToggle } from "../components/ThemeToggle";

export default function LoginPage() {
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
      const formData = new URLSearchParams();
      formData.append("username", email);
      formData.append("password", password);

      const res = await fetch(`${apiUrl}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      });

      const data = await res.json();

      if (res.ok) {
        login(data.access_token);
      } else {
        const errorMsg = Array.isArray(data.detail)
          ? data.detail[0].msg
          : data.detail || "بيانات الدخول غير صحيحة";
        setError(errorMsg);
      }
    } catch (err) {
      setError("لا يمكن الاتصال بالخادم. يرجى المحاولة لاحقاً.");
    } finally {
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
        className="hidden md:flex auth-brand-panel"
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
            <Zap size={12} strokeWidth={2.5} />
            ديمقراطية البيانات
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
            "البيانات هي لغة المستقبل، والتحليل هو مفتاحها."
          </h1>
          <p
            style={{
              fontSize: "var(--text-base)",
              lineHeight: 1.7,
              color: "var(--color-fg-muted)",
            }}
          >
            استعد للغوص في أعماق بياناتك. منصة رؤيتك تمنحك القدرة على استخراج أدق الرؤى والتقارير في ثوانٍ، دون الحاجة لأي خبرة برمجية.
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
          <Shield size={14} /> اتصال آمن ومشفر بالكامل
        </div>

        {/* Decorative background element */}
        <div
          style={{
            position: "absolute",
            bottom: "-10%",
            left: "-10%",
            width: "50%",
            height: "50%",
            background: "var(--color-fg)",
            opacity: 0.02,
            borderRadius: "50%",
            filter: "blur(60px)",
          }}
        />
      </div>

      {/* ── Left Side: Form ── */}
      <div
        className="auth-form-panel"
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
              تسجيل الدخول
            </h2>
            <p style={{ color: "var(--color-fg-muted)", fontSize: "var(--text-sm)" }}>
              مرحباً بعودتك إلى منصة رؤيتك.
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
              {loading ? <Loader2 size={16} className="animate-spin" /> : "تسجيل الدخول"}
              {!loading && <ArrowLeft size={16} />}
            </button>
          </form>

          <div style={{ marginTop: "var(--space-2)" }}>
            <span style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)" }}>ليس لديك حساب؟ </span>
            <Link
              href="/register"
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
              أنشئ حساباً جديداً
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
