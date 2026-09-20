"use client";

import React from "react";
import Link from "next/link";

type Variant = "primary" | "ghost" | "text";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  as?: "button" | "a";
  href?: string;
  target?: string;
  rel?: string;
  children: React.ReactNode;
}

const styles: Record<Variant, React.CSSProperties> = {
  primary: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    padding: "12px 28px",
    background: "var(--color-fg)",
    color: "var(--color-bg)",
    fontFamily: "var(--font-sans)",
    fontSize: "var(--text-sm)",
    fontWeight: 500,
    border: "none",
    borderRadius: "2px",
    cursor: "pointer",
    textDecoration: "none",
    transition: "background var(--duration-base) var(--ease), filter var(--duration-base) var(--ease), opacity var(--duration-base) var(--ease)",
  },
  ghost: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    padding: "12px 28px",
    background: "transparent",
    color: "var(--color-fg)",
    fontFamily: "var(--font-sans)",
    fontSize: "var(--text-sm)",
    fontWeight: 500,
    border: "1px solid var(--color-border-strong)",
    borderRadius: "2px",
    cursor: "pointer",
    textDecoration: "none",
    transition: "background var(--duration-base) var(--ease), border-color var(--duration-base) var(--ease)",
  },
  text: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "6px",
    padding: "0",
    background: "transparent",
    color: "var(--color-fg)",
    fontFamily: "var(--font-sans)",
    fontSize: "var(--text-sm)",
    fontWeight: 500,
    border: "none",
    cursor: "pointer",
    textDecoration: "none",
    borderBottom: "1px solid transparent",
    transition: "border-color var(--duration-base) var(--ease)",
  },
};

export function Button({
  variant = "primary",
  as = "button",
  href,
  children,
  disabled,
  style,
  ...props
}: ButtonProps) {
  const base = styles[variant];

  const hoverStyle: React.CSSProperties =
    variant === "primary"
      ? { filter: "brightness(0.9)" }
      : variant === "ghost"
      ? { background: "var(--color-surface)" }
      : { borderBottomColor: "var(--color-fg)" };

  const disabledStyle: React.CSSProperties = disabled
    ? { opacity: 0.4, cursor: "not-allowed", pointerEvents: "none" }
    : {};

  if (as === "a" && href) {
    return (
      <Link
        href={href}
        style={{ ...base, ...disabledStyle, ...style }}
        onMouseEnter={(e) => {
          if (!disabled) Object.assign((e.currentTarget as HTMLElement).style, hoverStyle);
        }}
        onMouseLeave={(e) => {
          if (!disabled) {
            const el = e.currentTarget as HTMLElement;
            el.style.background = base.background as string;
            el.style.filter = "none";
            el.style.borderBottomColor = variant === "text" ? "transparent" : "";
          }
        }}
        {...(props as unknown as React.AnchorHTMLAttributes<HTMLAnchorElement>)}
      >
        {children}
      </Link>
    );
  }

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
        if (!disabled) {
          const el = e.currentTarget as HTMLElement;
          el.style.background = base.background as string;
          el.style.filter = "none";
          el.style.borderBottomColor = variant === "text" ? "transparent" : "";
        }
        props.onMouseLeave?.(e);
      }}
    >
      {children}
    </button>
  );
}
