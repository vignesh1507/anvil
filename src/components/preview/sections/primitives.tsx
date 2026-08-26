"use client";

import type { CSSProperties, ReactNode } from "react";

import { accentText, type PreviewTheme } from "@/components/preview/theme";

export function Band({
  theme,
  children,
  tint = false,
  style,
}: {
  theme: PreviewTheme;
  children: ReactNode;
  tint?: boolean;
  style?: CSSProperties;
}) {
  return (
    <section
      style={{
        paddingBlock: theme.space.section,
        paddingInline: "clamp(1.25rem, 5vw, 3.5rem)",
        backgroundColor: tint ? theme.surface : "transparent",
        borderTop: tint ? `1px solid ${theme.hairline}` : undefined,
        borderBottom: tint ? `1px solid ${theme.hairline}` : undefined,
        ...style,
      }}
    >
      <div style={{ marginInline: "auto", maxWidth: "68rem" }}>{children}</div>
    </section>
  );
}

export function SectionHeading({
  theme,
  eyebrow,
  heading,
  subheading,
  align = "center",
}: {
  theme: PreviewTheme;
  eyebrow?: string;
  heading: string;
  subheading?: string;
  align?: "center" | "left";
}) {
  if (!heading && !subheading) return null;
  return (
    <div
      style={{
        textAlign: align,
        marginInline: align === "center" ? "auto" : undefined,
        maxWidth: align === "center" ? "42rem" : undefined,
        marginBottom: "2.25rem",
      }}
    >
      {eyebrow ? (
        <p
          style={{
            color: accentText(theme),
            fontSize: "0.72rem",
            fontWeight: 600,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            marginBottom: "0.75rem",
          }}
        >
          {eyebrow}
        </p>
      ) : null}
      {heading ? (
        <h2
          style={{
            fontSize: "clamp(1.5rem, 3.2vw, 2.1rem)",
            fontWeight: 650,
            letterSpacing: "-0.02em",
            lineHeight: 1.15,
          }}
        >
          {heading}
        </h2>
      ) : null}
      {subheading ? (
        <p
          style={{
            marginTop: "0.75rem",
            color: theme.muted,
            fontSize: "0.95rem",
            lineHeight: 1.6,
          }}
        >
          {subheading}
        </p>
      ) : null}
    </div>
  );
}

export function Card({
  theme,
  children,
  featured = false,
  style,
}: {
  theme: PreviewTheme;
  children: ReactNode;
  featured?: boolean;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        backgroundColor: featured ? theme.surfaceAlt : theme.surface,
        border: `1px solid ${featured ? theme.primary : theme.hairline}`,
        borderRadius: theme.radius.card,
        padding: "1.25rem",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function Cta({
  theme,
  label,
  onClick,
  variant = "primary",
}: {
  theme: PreviewTheme;
  label: string;
  onClick?: () => void;
  variant?: "primary" | "secondary";
}) {
  if (!label) return null;
  const interactive = Boolean(onClick);
  return (
    <button
      type="button"
      onClick={onClick}
      // A CTA that goes nowhere shouldn't pretend it does.
      style={{
        appearance: "none",
        border:
          variant === "primary" ? "1px solid transparent" : `1px solid ${theme.hairline}`,
        backgroundColor: variant === "primary" ? theme.primary : "transparent",
        color: variant === "primary" ? theme.onPrimary : theme.text,
        borderRadius: theme.radius.pill,
        padding: "0.7rem 1.35rem",
        fontSize: "0.9rem",
        fontWeight: 600,
        cursor: interactive ? "pointer" : "default",
        transition: "opacity 0.15s ease, transform 0.15s ease",
      }}
      onMouseEnter={(event) => {
        if (interactive) event.currentTarget.style.opacity = "0.88";
      }}
      onMouseLeave={(event) => {
        event.currentTarget.style.opacity = "1";
      }}
    >
      {label}
    </button>
  );
}

export function Pill({
  theme,
  children,
}: {
  theme: PreviewTheme;
  children: ReactNode;
}) {
  return (
    <span
      style={{
        display: "inline-block",
        border: `1px solid ${theme.hairline}`,
        borderRadius: theme.radius.pill,
        padding: "0.2rem 0.6rem",
        fontSize: "0.7rem",
        color: theme.muted,
      }}
    >
      {children}
    </span>
  );
}

export function grid(columns: number, gap: string) {
  return {
    display: "grid",
    gap,
    gridTemplateColumns: `repeat(auto-fit, minmax(${columns >= 3 ? "15rem" : "19rem"}, 1fr))`,
  } satisfies CSSProperties;
}
