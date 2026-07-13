"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Sparkles, Box, Cpu, Network } from "lucide-react";

interface ProviderSelectProps {
  value: string;
  onChange: (value: string) => void;
}

const PROVIDERS = [
  { id: "gemini", name: "Google Gemini", icon: Sparkles },
  { id: "openai", name: "OpenAI", icon: Box },
  { id: "anthropic", name: "Claude", icon: Cpu },
  { id: "openrouter", name: "OpenRouter", icon: Network },
];

export function ProviderSelect({ value, onChange }: ProviderSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedProvider = PROVIDERS.find((p) => p.id === value) || PROVIDERS[0];
  const SelectedIcon = selectedProvider.icon;

  return (
    <div ref={ref} style={{ position: "relative", width: "160px" }}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "var(--color-surface)",
          border: "1px solid var(--color-border)",
          padding: "8px 12px",
          borderRadius: "8px",
          fontSize: "var(--text-xs)",
          color: "var(--color-fg)",
          cursor: "pointer",
          fontFamily: "var(--font-sans)",
          transition: "all var(--duration-base) var(--ease)",
          boxShadow: "var(--shadow-sm)",
          direction: "ltr",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <SelectedIcon size={14} style={{ color: "var(--color-fg-muted)" }} />
          <span style={{ fontWeight: 500 }}>{selectedProvider.name}</span>
        </div>
        <ChevronDown size={14} style={{ color: "var(--color-fg-muted)", transition: "transform 0.2s", transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }} />
      </button>

      {isOpen && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            width: "100%",
            background: "var(--color-bg)",
            border: "1px solid var(--color-border)",
            borderRadius: "8px",
            boxShadow: "var(--shadow-md)",
            zIndex: 50,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            direction: "ltr",
          }}
        >
          {PROVIDERS.map((provider) => {
            const Icon = provider.icon;
            const isSelected = provider.id === value;
            return (
              <button
                key={provider.id}
                type="button"
                onClick={() => {
                  onChange(provider.id);
                  setIsOpen(false);
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  width: "100%",
                  padding: "10px 12px",
                  background: isSelected ? "var(--color-surface)" : "transparent",
                  border: "none",
                  borderBottom: "1px solid var(--color-border)",
                  cursor: "pointer",
                  textAlign: "left",
                  fontSize: "var(--text-xs)",
                  color: isSelected ? "var(--color-fg)" : "var(--color-fg-muted)",
                  transition: "background 0.1s",
                  fontFamily: "var(--font-sans)",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "var(--color-surface)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = isSelected ? "var(--color-surface)" : "transparent")}
              >
                <Icon size={14} style={{ color: isSelected ? "var(--color-fg)" : "var(--color-fg-muted)" }} />
                <span style={{ fontWeight: isSelected ? 600 : 400 }}>{provider.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
