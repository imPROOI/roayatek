"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../context/AuthContext";
import { Mail, Lock, Loader2, ArrowLeft } from "lucide-react";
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
      
      // 1. Register user
      const registerRes = await fetch(`${apiUrl}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const registerData = await registerRes.json();

      if (!registerRes.ok) {
        setError(registerData.detail || "حدث خطأ أثناء التسجيل");
        setLoading(false);
        return;
      }

      // 2. Automatically log them in
      const formData = new URLSearchParams();
      formData.append("username", email);
      formData.append("password", password);

      const loginRes = await fetch(`${apiUrl}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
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
        minHeight: "100vh",
        background: "var(--color-bg)",
        color: "var(--color-fg)",
        fontFamily: "var(--font-sans)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* ── Topnav ── */}
      <nav
        style={{
          height: "56px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 var(--space-8)",
          borderBottom: "1px solid var(--color-border)",
        }}
      >
        <Link
          href="/"
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "var(--text-lg)",
            fontWeight: 700,
            letterSpacing: "-0.03em",
            textDecoration: "none",
            color: "var(--color-fg)",
          }}
        >
          رؤيتك
        </Link>
        <ThemeToggle />
      </nav>

      <main
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "var(--space-8)",
        }}
      >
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
          {/* Header */}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
            <h1
              style={{
                fontFamily: "var(--font-serif)",
                fontSize: "var(--text-2xl)",
                fontWeight: 700,
                color: "var(--color-fg)",
                letterSpacing: "-0.02em",
              }}
            >
              حساب جديد
            </h1>
            <p style={{ color: "var(--color-fg-muted)", fontSize: "var(--text-sm)" }}>
              انضم إلينا وابدأ بتحليل بياناتك بذكاء.
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div
              style={{
                padding: "var(--space-3)",
                background: "var(--color-surface)",
                border: "1px solid var(--color-danger)",
                color: "var(--color-danger)",
                fontSize: "var(--text-sm)",
              }}
            >
              {error}
            </div>
          )}

          {/* Form */}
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

          {/* Footer Link */}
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
              }}
            >
              تسجيل الدخول
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
