"use client";

import React from "react";

type Variant = "primary" | "ghost" | "text";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  as?: "button" | "a";
  href?: string;
  children: React.ReactNode;
}

const styles: Record<Variant, React.CSSProperties> = {
  primary: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    padding: "12px 28px",
    background: "#0a0a0a",
    color: "#ffffff",
    fontFamily: "var(--font-sans)",
    fontSize: "var(--text-sm)",
    fontWeight: 500,
    letterSpacing: "0.01em",
    border: "none",
    cursor: "pointer",
    transition: "background var(--duration-base) var(--ease)",
  },
  ghost: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    padding: "12px 28px",
    background: "transparent",
    color: "#0a0a0a",
    fontFamily: "var(--font-sans)",
    fontSize: "var(--text-sm)",
    fontWeight: 500,
    border: "1px solid #0a0a0a",
    cursor: "pointer",
    transition: "background var(--duration-base) var(--ease)",
  },
  text: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: "0",
    background: "transparent",
    color: "#0a0a0a",
    fontFamily: "var(--font-sans)",
    fontSize: "var(--text-sm)",
    fontWeight: 500,
    border: "none",
    cursor: "pointer",
    borderBottom: "1px solid transparent",
    transition: "border-color var(--duration-base) var(--ease)",
  },
};

export function Button({
  variant = "primary",
  children,
  disabled,
  style,
  ...props
}: ButtonProps) {
  const base = styles[variant];

  const hoverStyle =
    variant === "primary"
      ? { background: "#262626" }
      : variant === "ghost"
      ? { background: "#f5f5f5" }
      : { borderBottomColor: "#0a0a0a" };

  const disabledStyle: React.CSSProperties = disabled
    ? { opacity: 0.4, cursor: "not-allowed", pointerEvents: "none" }
    : {};

  return (
    <button
      {...props}
      disabled={disabled}
      style={{ ...base, ...disabledStyle, ...style }}
      onMouseEnter={(e) => {
        if (!disabled) Object.assign((e.currentTarget as HTMLElement).style, hoverStyle);
        props.onMouseEnter?.(e);
      }}
      onMouseLeave={(e) => {
        if (!disabled)
          Object.assign((e.currentTarget as HTMLElement).style, {
            background: base.background,
            borderBottomColor:
              variant === "text" ? "transparent" : undefined,
          });
        props.onMouseLeave?.(e);
      }}
    >
      {children}
    </button>
  );
}
