"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, TableProperties, Settings as SettingsIcon, X, BookOpen, Upload, MessageSquare } from "lucide-react";
import { useState, useEffect } from "react";
import { ProviderSelect } from "./ProviderSelect";
import { ThemeToggle } from "./ThemeToggle";
import { useAuth } from "../context/AuthContext";

const NAV_ITEMS = [
  { href: "/dashboard", icon: LayoutDashboard, label: "لوحة التحكم" },
  { href: "/data-summary", icon: TableProperties, label: "ملخص البيانات" },
  { href: "/chat", icon: MessageSquare, label: "المحادثة الذكية" },
  { href: "/analyst-guide", icon: BookOpen, label: "دليل المحلل" },
  { href: "/",              icon: Upload, label: "رفع بيانات" },
];

interface SidebarProps {
  userName?: string;
  userPlan?: string;
}

export function Sidebar({ userPlan = "النسخة المجانية" }: SidebarProps) {
  const pathname = usePathname();
  const { userEmail } = useAuth();
  
  const displayEmail = userEmail || "مستخدم";
  const userName = displayEmail.split('@')[0];
  const initials = userName.substring(0, 2).toUpperCase();
  
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [aiProvider, setAiProvider] = useState("gemini");

  useEffect(() => {
    if (isSettingsOpen) {
      const savedKey = localStorage.getItem("userApiKey");
      const savedProvider = localStorage.getItem("aiProvider") || "gemini";
      if (savedKey) setApiKey(savedKey);
      setAiProvider(savedProvider);
    }
  }, [isSettingsOpen]);

  const saveSettings = () => {
    localStorage.setItem("userApiKey", apiKey);
    localStorage.setItem("aiProvider", aiProvider);
    setIsSettingsOpen(false);
  };

  return (
    <>
      <aside
        style={{
          width: "220px",
          minWidth: "220px",
          background: "var(--color-bg)",
          borderLeft: "1px solid var(--color-border)",
          display: "flex",
          flexDirection: "column",
          height: "100vh",
        }}
      >
        {/* Logo */}
        <div
          style={{
            padding: "var(--space-6) var(--space-6)",
            borderBottom: "1px solid var(--color-border)",
          }}
        >
          <Link href="/" style={{ textDecoration: "none" }}>
            <span
              style={{
                fontFamily: "var(--font-serif)",
                fontSize: "var(--text-lg)",
                fontWeight: 700,
                color: "var(--color-fg)",
                letterSpacing: "0",
              }}
            >
              رؤيتك
            </span>
          </Link>
        </div>

        {/* Nav */}
        <nav
          style={{
            flex: 1,
            padding: "var(--space-4) var(--space-4)",
            display: "flex",
            flexDirection: "column",
            gap: "2px",
          }}
        >
          {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "var(--space-3)",
                  padding: "10px var(--space-3)",
                  color: active ? "var(--color-fg)" : "var(--color-fg-muted)",
                  fontWeight: active ? 600 : 400,
                  fontSize: "var(--text-sm)",
                  textDecoration: "none",
                  borderRight: active ? "2px solid var(--color-fg)" : "2px solid transparent",
                  paddingRight: active ? "calc(var(--space-3) - 2px)" : "var(--space-3)",
                  transition: "color var(--duration-base) var(--ease), border-color var(--duration-base) var(--ease)",
                  background: "transparent",
                }}
                onMouseEnter={(e) => {
                  if (!active) {
                    (e.currentTarget as HTMLElement).style.color = "var(--color-fg)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!active) {
                    (e.currentTarget as HTMLElement).style.color = "var(--color-fg-muted)";
                  }
                }}
              >
                <Icon size={16} strokeWidth={active ? 2.5 : 1.5} />
                {label}
              </Link>
            );
          })}
          
          {/* Settings Button */}
          <button
            onClick={() => setIsSettingsOpen(true)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-3)",
              padding: "10px var(--space-3)",
              color: "var(--color-fg-muted)",
              fontWeight: 400,
              fontSize: "var(--text-sm)",
              textDecoration: "none",
              borderRight: "2px solid transparent",
              paddingRight: "var(--space-3)",
              transition: "color var(--duration-base) var(--ease)",
              background: "transparent",
              borderTop: "none", borderLeft: "none", borderBottom: "none",
              cursor: "pointer",
              fontFamily: "var(--font-sans)",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.color = "var(--color-fg)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.color = "var(--color-fg-muted)";
            }}
          >
            <SettingsIcon size={16} strokeWidth={1.5} />
            الإعدادات
          </button>
        </nav>

        {/* User */}
        <div
          style={{
            padding: "var(--space-4) var(--space-4)",
            borderTop: "1px solid var(--color-border)",
            display: "flex",
            alignItems: "center",
            gap: "var(--space-3)",
            cursor: "pointer",
          }}
        >
          {/* Avatar */}
          <div
            style={{
              width: "32px",
              height: "32px",
              background: "var(--color-fg)",
              color: "var(--color-bg)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "var(--font-mono)",
              fontSize: "var(--text-xs)",
              fontWeight: 600,
              flexShrink: 0,
            }}
          >
            {initials}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <span style={{ fontSize: "var(--text-sm)", fontWeight: 600, color: "var(--color-fg)" }}>
              {userName}
            </span>
            <div style={{ marginTop: "4px" }}>
              <ThemeToggle showHint={false} />
            </div>
          </div>
        </div>
      </aside>

      {/* Settings Modal */}
      {isSettingsOpen && (
        <div style={{
          position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
          background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center",
          zIndex: 50,
        }}>
          <div style={{
            background: "var(--color-bg)", padding: "var(--space-6)", width: "100%", maxWidth: "400px",
            border: "1px solid var(--color-border)", display: "flex", flexDirection: "column", gap: "var(--space-4)",
            boxShadow: "0 10px 25px -5px rgba(0,0,0,0.1)",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "var(--text-lg)", fontWeight: 700 }}>الإعدادات</h3>
              <button onClick={() => setIsSettingsOpen(false)} style={{ background: "transparent", border: "none", cursor: "pointer" }}>
                <X size={18} />
              </button>
            </div>
            
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
              <label style={{ fontSize: "var(--text-xs)", fontWeight: 600, color: "var(--color-fg-muted)", textTransform: "uppercase", marginBottom: "var(--space-2)" }}>
                مزود الذكاء الاصطناعي
              </label>
              <ProviderSelect value={aiProvider} onChange={setAiProvider} />

              <label style={{ fontSize: "var(--text-xs)", fontWeight: 600, color: "var(--color-fg-muted)", textTransform: "uppercase", marginTop: "var(--space-2)" }}>
                مفتاح API
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIza…"
                style={{
                  width: "100%", background: "transparent", border: "none", borderBottom: "1px solid var(--color-border)",
                  padding: "var(--space-2) 0", fontSize: "var(--text-sm)", fontFamily: "var(--font-mono)",
                  color: "var(--color-fg)", outline: "none", transition: "border-color var(--duration-base) var(--ease)",
                }}
                onFocus={(e) => ((e.currentTarget as HTMLElement).style.borderBottomColor = "var(--color-fg)")}
                onBlur={(e) => ((e.currentTarget as HTMLElement).style.borderBottomColor = "var(--color-border)")}
              />
            </div>
            
            <button
              onClick={saveSettings}
              style={{
                marginTop: "var(--space-2)", padding: "8px", background: "var(--color-fg)", color: "var(--color-bg)",
                border: "none", cursor: "pointer", fontSize: "var(--text-sm)", fontWeight: 500, fontFamily: "var(--font-sans)",
              }}
            >
              حفظ الإعدادات
            </button>
          </div>
        </div>
      )}
    </>
  );
}
