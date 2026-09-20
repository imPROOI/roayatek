"use client";

import { Search, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../context/AuthContext";

interface TopBarProps {
  onSearch?: (query: string) => void;
}

export function TopBar({ onSearch }: TopBarProps) {
  const { isAuthenticated, logout } = useAuth();
  const router = useRouter();

  return (
    <header
      style={{
        height: "52px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 clamp(var(--space-4), 3vw, var(--space-8))",
        background: "var(--color-bg)",
        borderBottom: "1px solid var(--color-border)",
        flexShrink: 0,
        gap: "var(--space-4)",
        position: "sticky",
        top: 0,
        zIndex: 20,
      }}
    >
      {/* Search */}
      <div style={{ position: "relative", width: "100%", maxWidth: "280px" }}>
        <Search
          size={13}
          style={{
            position: "absolute",
            right: "0",
            top: "50%",
            transform: "translateY(-50%)",
            color: "var(--color-fg-muted)",
            pointerEvents: "none",
          }}
        />
        <input
          type="text"
          placeholder="البحث…"
          onChange={(e) => onSearch?.(e.target.value)}
          style={{
            width: "100%",
            background: "transparent",
            border: "none",
            borderBottom: "1px solid var(--color-border)",
            padding: "4px 20px 4px 0",
            fontSize: "var(--text-sm)",
            color: "var(--color-fg)",
            fontFamily: "var(--font-sans)",
            outline: "none",
            transition: "border-color var(--duration-base) var(--ease)",
          }}
          onFocus={(e) => ((e.currentTarget as HTMLElement).style.borderBottomColor = "var(--color-fg)")}
          onBlur={(e) => ((e.currentTarget as HTMLElement).style.borderBottomColor = "var(--color-border)")}
        />
      </div>

      {/* Actions */}
      <div style={{ display: "flex", alignItems: "center", gap: "clamp(var(--space-3), 2vw, var(--space-6))", flexShrink: 0 }}>
        {/* رفع جديد — hidden on very small screens */}
        <Link
          href="/"
          className="topbar-title"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            fontSize: "var(--text-xs)",
            fontWeight: 600,
            color: "var(--color-fg-muted)",
            textDecoration: "none",
            transition: "color var(--duration-base) var(--ease)",
            whiteSpace: "nowrap",
          }}
          onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = "var(--color-fg)")}
          onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = "var(--color-fg-muted)")}
        >
          رفع جديد <ArrowUpRight size={12} />
        </Link>

        <button
          onClick={() => window.print()}
          className="btn-press"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "var(--space-2)",
            padding: "5px 14px",
            background: "var(--color-fg)",
            color: "var(--color-bg)",
            fontFamily: "var(--font-sans)",
            fontSize: "var(--text-xs)",
            fontWeight: 600,
            border: "none",
            borderRadius: "2px",
            cursor: "pointer",
            transition: "filter var(--duration-base) var(--ease), opacity var(--duration-base) var(--ease)",
            whiteSpace: "nowrap",
          }}
          onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.filter = "brightness(0.9)")}
          onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.filter = "none")}
        >
          طباعة الشاشة
        </button>

        <button
          className="btn-press"
          onClick={() => {
            if (isAuthenticated) {
              logout();
            } else {
              router.push("/login");
            }
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "var(--space-2)",
            padding: "5px 14px",
            background: "transparent",
            color: "var(--color-fg)",
            fontFamily: "var(--font-sans)",
            fontSize: "var(--text-xs)",
            fontWeight: 600,
            border: "1px solid var(--color-border)",
            borderRadius: "2px",
            cursor: "pointer",
            transition: "border-color var(--duration-base) var(--ease), background var(--duration-base) var(--ease)",
            whiteSpace: "nowrap",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.borderColor = "var(--color-fg)";
            (e.currentTarget as HTMLElement).style.background = "var(--color-surface)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.borderColor = "var(--color-border)";
            (e.currentTarget as HTMLElement).style.background = "transparent";
          }}
        >
          {isAuthenticated ? "تسجيل الخروج" : "تسجيل الدخول"}
        </button>
      </div>
    </header>
  );
}
