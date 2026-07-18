"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, TableProperties, Settings as SettingsIcon,
  X, BookOpen, Upload, MessageSquare, Menu, BarChart2, Folder
} from "lucide-react";
import { useState, useEffect, useCallback } from "react";
import { ProviderSelect } from "./ProviderSelect";
import { ThemeToggle } from "./ThemeToggle";
import { useAuth } from "../context/AuthContext";

const NAV_ITEMS = [
  { href: "/dashboard",    icon: LayoutDashboard,  label: "لوحة التحكم" },
  { href: "/data-summary", icon: TableProperties,  label: "ملخص البيانات" },
  { href: "/chart-builder",icon: BarChart2,        label: "صانع المخططات" },
  { href: "/chat",         icon: MessageSquare,    label: "المحادثة" },
  { href: "/projects",     icon: Folder,           label: "المشاريع" },
  { href: "/analyst-guide",icon: BookOpen,         label: "دليل المحلل" },
  { href: "/",             icon: Upload,           label: "رفع بيانات" },
];

interface SidebarProps {
  userPlan?: string;
}

export function Sidebar({ userPlan = "النسخة المجانية" }: SidebarProps) {
  const pathname = usePathname();
  const { userEmail } = useAuth();

  const displayEmail = userEmail || "مستخدم";
  const userName = displayEmail.split("@")[0];
  const initials = userName.substring(0, 2).toUpperCase();

  const [isOpen, setIsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [aiProvider, setAiProvider] = useState("gemini");

  // Close sidebar when route changes on mobile
  useEffect(() => { setIsOpen(false); }, [pathname]);

  // Lock body scroll when mobile sidebar is open
  useEffect(() => {
    if (isOpen) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => { document.body.style.overflow = ""; };
  }, [isOpen]);

  useEffect(() => {
    if (isSettingsOpen) {
      const savedKey = localStorage.getItem("userApiKey");
      const savedProvider = localStorage.getItem("aiProvider") || "gemini";
      if (savedKey) setApiKey(savedKey);
      setAiProvider(savedProvider);
    }
  }, [isSettingsOpen]);

  const saveSettings = useCallback(() => {
    localStorage.setItem("userApiKey", apiKey);
    localStorage.setItem("aiProvider", aiProvider);
    setIsSettingsOpen(false);
  }, [apiKey, aiProvider]);

  const sidebarContent = (
    <>
      {/* Logo */}
      <div style={{
        padding: "var(--space-6)",
        borderBottom: "1px solid var(--color-border)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}>
        <Link href="/" style={{ textDecoration: "none" }}>
          <span style={{
            fontFamily: "var(--font-serif)",
            fontSize: "var(--text-lg)",
            fontWeight: 700,
            color: "var(--color-fg)",
          }}>
            رؤيتك
          </span>
        </Link>
        {/* Mobile close button */}
        <button
          className="md:hidden"
          onClick={() => setIsOpen(false)}
          aria-label="إغلاق القائمة"
          style={{
            background: "transparent",
            border: "none",
            cursor: "pointer",
            color: "var(--color-fg-muted)",
            display: "flex",
            alignItems: "center",
            padding: "4px",
            borderRadius: "4px",
            transition: "color var(--duration-base) var(--ease)",
          }}
          onMouseEnter={e => (e.currentTarget.style.color = "var(--color-fg)")}
          onMouseLeave={e => (e.currentTarget.style.color = "var(--color-fg-muted)")}
        >
          <X size={18} />
        </button>
      </div>

      {/* Nav */}
      <nav style={{
        flex: 1,
        padding: "var(--space-3) var(--space-3)",
        display: "flex",
        flexDirection: "column",
        gap: "2px",
        overflowY: "auto",
      }}>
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
                transition: "color var(--duration-base) var(--ease), background var(--duration-base) var(--ease)",
                background: active ? "var(--color-surface)" : "transparent",
                borderRadius: active ? "0 4px 4px 0" : "0 4px 4px 0",
              }}
              onMouseEnter={e => {
                if (!active) {
                  (e.currentTarget as HTMLElement).style.color = "var(--color-fg)";
                  (e.currentTarget as HTMLElement).style.background = "var(--color-surface)";
                }
              }}
              onMouseLeave={e => {
                if (!active) {
                  (e.currentTarget as HTMLElement).style.color = "var(--color-fg-muted)";
                  (e.currentTarget as HTMLElement).style.background = "transparent";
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
            border: "none",
            borderRadius: "0 4px 4px 0",
            transition: "color var(--duration-base) var(--ease), background var(--duration-base) var(--ease)",
            background: "transparent",
            cursor: "pointer",
            fontFamily: "var(--font-sans)",
            textAlign: "right",
            width: "100%",
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLElement).style.color = "var(--color-fg)";
            (e.currentTarget as HTMLElement).style.background = "var(--color-surface)";
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLElement).style.color = "var(--color-fg-muted)";
            (e.currentTarget as HTMLElement).style.background = "transparent";
          }}
        >
          <SettingsIcon size={16} strokeWidth={1.5} />
          الإعدادات
        </button>
      </nav>

      {/* User footer */}
      <div style={{
        padding: "var(--space-4)",
        borderTop: "1px solid var(--color-border)",
        display: "flex",
        alignItems: "center",
        gap: "var(--space-3)",
      }}>
        <div style={{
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
          borderRadius: "50%",
        }}>
          {initials}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "2px", flex: 1, minWidth: 0 }}>
          <span style={{
            fontSize: "var(--text-sm)",
            fontWeight: 600,
            color: "var(--color-fg)",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}>
            {userName}
          </span>
          <div style={{ marginTop: "2px" }}>
            <ThemeToggle showHint={false} />
          </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* ─── Desktop Sidebar ─── */}
      <aside
        className="desktop-sidebar"
        style={{
          width: "var(--sidebar-w)",
          minWidth: "var(--sidebar-w)",
          background: "var(--color-bg)",
          borderLeft: "1px solid var(--color-border)",
          display: "flex",
          flexDirection: "column",
          height: "100vh",
          position: "relative",
          zIndex: 10,
        }}
      >
        {sidebarContent}
      </aside>

      {/* ─── Mobile Sidebar (slide-in) ─── */}
      <div
        className={`sidebar-overlay${isOpen ? " active" : ""}`}
        onClick={() => setIsOpen(false)}
        aria-hidden="true"
      />
      <aside
        className={`desktop-sidebar${isOpen ? " open" : ""}`}
        aria-label="القائمة الجانبية"
        style={{
          width: "var(--sidebar-w)",
          background: "var(--color-bg)",
          borderLeft: "1px solid var(--color-border)",
          display: "flex",
          flexDirection: "column",
          height: "100vh",
          position: "fixed",
          right: 0,
          top: 0,
          zIndex: 50,
          transform: isOpen ? "translateX(0)" : "translateX(100%)",
          transition: "transform var(--duration-slow) var(--ease)",
          boxShadow: isOpen ? "var(--shadow-lg)" : "none",
        }}
      >
        {sidebarContent}
      </aside>

      {/* ─── Mobile Bottom Navigation ─── */}
      <nav className="mobile-nav" aria-label="التنقل السريع">
        {NAV_ITEMS.slice(0, 4).map(({ href, icon: Icon, label }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "3px",
                color: active ? "var(--color-fg)" : "var(--color-fg-muted)",
                textDecoration: "none",
                fontSize: "0.6rem",
                fontWeight: active ? 600 : 400,
                padding: "6px 8px",
                borderRadius: "8px",
                background: active ? "var(--color-surface)" : "transparent",
                transition: "color var(--duration-base) var(--ease), background var(--duration-base) var(--ease)",
                flex: 1,
                justifyContent: "center",
              }}
            >
              <Icon size={20} strokeWidth={active ? 2.5 : 1.5} />
              <span>{label}</span>
            </Link>
          );
        })}
        {/* Menu button for settings / more */}
        <button
          onClick={() => setIsOpen(true)}
          aria-label="المزيد"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "3px",
            color: "var(--color-fg-muted)",
            background: "transparent",
            border: "none",
            fontSize: "0.6rem",
            fontWeight: 400,
            padding: "6px 8px",
            borderRadius: "8px",
            cursor: "pointer",
            flex: 1,
            justifyContent: "center",
            fontFamily: "var(--font-sans)",
            transition: "color var(--duration-base) var(--ease)",
          }}
        >
          <Menu size={20} strokeWidth={1.5} />
          <span>المزيد</span>
        </button>
      </nav>

      {/* ─── Settings Modal ─── */}
      {isSettingsOpen && (
        <div
          style={{
            position: "fixed", inset: 0,
            background: "rgba(0,0,0,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
            backdropFilter: "blur(3px)",
            WebkitBackdropFilter: "blur(3px)",
            animation: "fadeIn 0.2s var(--ease) both",
            padding: "var(--space-4)",
          }}
          onClick={e => { if (e.target === e.currentTarget) setIsSettingsOpen(false); }}
        >
          <div
            className="animate-fade-in-up"
            style={{
              background: "var(--color-bg)",
              padding: "var(--space-6)",
              width: "100%",
              maxWidth: "400px",
              border: "1px solid var(--color-border)",
              display: "flex",
              flexDirection: "column",
              gap: "var(--space-4)",
              boxShadow: "var(--shadow-lg)",
              borderRadius: "4px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "var(--text-lg)", fontWeight: 700 }}>الإعدادات</h3>
              <button
                onClick={() => setIsSettingsOpen(false)}
                aria-label="إغلاق"
                style={{
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--color-fg-muted)",
                  padding: "4px",
                  borderRadius: "4px",
                  transition: "color var(--duration-base) var(--ease)",
                }}
                onMouseEnter={e => (e.currentTarget.style.color = "var(--color-fg)")}
                onMouseLeave={e => (e.currentTarget.style.color = "var(--color-fg-muted)")}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
              <div>
                <label style={{
                  display: "block",
                  fontSize: "var(--text-xs)",
                  fontWeight: 600,
                  color: "var(--color-fg-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.1em",
                  marginBottom: "var(--space-2)",
                }}>
                  مزود الذكاء الاصطناعي
                </label>
                <ProviderSelect value={aiProvider} onChange={setAiProvider} />
              </div>

              <div>
                <label style={{
                  display: "block",
                  fontSize: "var(--text-xs)",
                  fontWeight: 600,
                  color: "var(--color-fg-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.1em",
                  marginBottom: "var(--space-2)",
                }}>
                  مفتاح API
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={e => setApiKey(e.target.value)}
                  placeholder="AIza…"
                  className="input-underline"
                  style={{ fontFamily: "var(--font-mono)" }}
                  onFocus={e => (e.currentTarget.style.borderBottomColor = "var(--color-fg)")}
                  onBlur={e => (e.currentTarget.style.borderBottomColor = "var(--color-border)")}
                />
              </div>
            </div>

            <button
              onClick={saveSettings}
              className="btn-press"
              style={{
                marginTop: "var(--space-2)",
                padding: "10px",
                background: "var(--color-fg)",
                color: "var(--color-bg)",
                border: "none",
                cursor: "pointer",
                fontSize: "var(--text-sm)",
                fontWeight: 500,
                fontFamily: "var(--font-sans)",
                borderRadius: "2px",
                transition: "background var(--duration-base) var(--ease), opacity var(--duration-base) var(--ease)",
              }}
              onMouseEnter={e => (e.currentTarget.style.background = "#262626")}
              onMouseLeave={e => (e.currentTarget.style.background = "var(--color-fg)")}
            >
              حفظ الإعدادات
            </button>
          </div>
        </div>
      )}
    </>
  );
}
