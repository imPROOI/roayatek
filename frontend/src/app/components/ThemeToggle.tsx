"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";

export function ThemeToggle({ showHint = true, layout = "vertical" }: { showHint?: boolean, layout?: "vertical" | "horizontal" }) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div style={{ height: "40px" }} />;
  }

  const isDark = theme === "dark";

  return (
    <div style={{ 
      display: "flex", 
      flexDirection: layout === "vertical" ? "column" : "row", 
      alignItems: layout === "horizontal" ? "center" : "stretch",
      justifyContent: layout === "horizontal" ? "space-between" : "flex-start",
      gap: layout === "horizontal" ? "var(--space-4)" : "var(--space-2)" 
    }}>
      {showHint && (
        <p style={{ fontSize: "11px", color: "var(--color-fg-muted)", fontWeight: 500, margin: 0 }}>
          اوجعتك عينك؟ حول للدارك مود (:
        </p>
      )}
      <button
        onClick={() => setTheme(isDark ? "light" : "dark")}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          width: layout === "horizontal" ? "auto" : "100%",
          padding: "8px 12px",
          background: "var(--color-surface)",
          border: "1px solid var(--color-border)",
          borderRadius: "8px",
          cursor: "pointer",
          color: "var(--color-fg)",
          fontFamily: "var(--font-sans)",
          transition: "all var(--duration-base) var(--ease)",
        }}
      >
        {isDark ? <Sun size={16} /> : <Moon size={16} />}
        <span style={{ fontSize: "var(--text-xs)", fontWeight: 600 }}>
          {isDark ? "الوضع الفاتح ☀️" : "الوضع الليلي 🌙"}
        </span>
      </button>
    </div>
  );
}
