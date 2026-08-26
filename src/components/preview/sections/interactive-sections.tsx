"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { z } from "zod";

import type {
  chatSection,
  comparisonSection,
  dashboardSection,
  faqSection,
  formSection,
  tabsSection,
} from "@/lib/ai/sections";
import { apiFetch, ApiError } from "@/lib/api-client";
import { accentText, type PreviewTheme } from "@/components/preview/theme";
import {
  Band,
  Card,
  SectionHeading,
  grid,
} from "@/components/preview/sections/primitives";

/* ------------------------------------------------------------------- faq */

export function FaqSection({
  data,
  theme,
}: {
  data: z.infer<typeof faqSection>;
  theme: PreviewTheme;
}) {
  const [open, setOpen] = useState(0);

  return (
    <Band theme={theme}>
      <SectionHeading theme={theme} heading={data.heading} />
      <div style={{ maxWidth: "44rem", marginInline: "auto", display: "grid", gap: "0.6rem" }}>
        {data.items.map((item, index) => {
          const expanded = open === index;
          return (
            <div
              key={item.question}
              style={{
                border: `1px solid ${theme.hairline}`,
                borderRadius: theme.radius.card,
                backgroundColor: expanded ? theme.surface : "transparent",
                overflow: "hidden",
              }}
            >
              <button
                type="button"
                onClick={() => setOpen(expanded ? -1 : index)}
                aria-expanded={expanded}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "1rem",
                  padding: "0.95rem 1.1rem",
                  background: "none",
                  border: "none",
                  color: theme.text,
                  font: "inherit",
                  fontSize: "0.92rem",
                  fontWeight: 570,
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                {item.question}
                <span
                  style={{
                    color: accentText(theme),
                    transform: expanded ? "rotate(45deg)" : "none",
                    transition: "transform 0.18s ease",
                    fontSize: "1.1rem",
                    lineHeight: 1,
                  }}
                  aria-hidden="true"
                >
                  +
                </span>
              </button>
              {expanded ? (
                <p
                  style={{
                    padding: "0 1.1rem 1.05rem",
                    color: theme.muted,
                    fontSize: "0.88rem",
                    lineHeight: 1.65,
                  }}
                >
                  {item.answer}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
    </Band>
  );
}

/* ------------------------------------------------------------------ tabs */

export function TabsSection({
  data,
  theme,
}: {
  data: z.infer<typeof tabsSection>;
  theme: PreviewTheme;
}) {
  const [active, setActive] = useState(0);
  const item = data.items[active] ?? data.items[0];

  return (
    <Band theme={theme} tint>
      <SectionHeading theme={theme} heading={data.heading} />
      <div
        style={{
          display: "flex",
          gap: "0.35rem",
          justifyContent: "center",
          flexWrap: "wrap",
          marginBottom: "1.75rem",
        }}
      >
        {data.items.map((tab, index) => (
          <button
            key={tab.label}
            type="button"
            onClick={() => setActive(index)}
            style={{
              appearance: "none",
              border: `1px solid ${active === index ? theme.primary : theme.hairline}`,
              backgroundColor: active === index ? theme.primary : "transparent",
              color: active === index ? theme.onPrimary : theme.muted,
              borderRadius: theme.radius.pill,
              padding: "0.45rem 1rem",
              fontSize: "0.85rem",
              fontWeight: 570,
              cursor: "pointer",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <Card theme={theme} style={{ padding: "1.5rem", maxWidth: "44rem", marginInline: "auto" }}>
        <h3 style={{ fontSize: "1.05rem", fontWeight: 640 }}>{item.title}</h3>
        <p
          style={{
            marginTop: "0.55rem",
            color: theme.muted,
            fontSize: "0.9rem",
            lineHeight: 1.65,
          }}
        >
          {item.body}
        </p>
        <ul style={{ marginTop: "1rem", display: "grid", gap: "0.5rem" }}>
          {item.bullets.map((bullet) => (
            <li key={bullet} style={{ display: "flex", gap: "0.55rem", fontSize: "0.86rem" }}>
              <span style={{ color: accentText(theme) }}>✓</span>
              {bullet}
            </li>
          ))}
        </ul>
      </Card>
    </Band>
  );
}

/* ------------------------------------------------------------ comparison */

export function ComparisonSection({
  data,
  theme,
}: {
  data: z.infer<typeof comparisonSection>;
  theme: PreviewTheme;
}) {
  const cell = (value: string) => {
    const normalized = value.trim().toLowerCase();
    if (normalized === "yes" || normalized === "true") {
      return <span style={{ color: accentText(theme), fontSize: "1rem" }}>✓</span>;
    }
    if (normalized === "no" || normalized === "false") {
      return <span style={{ color: theme.subtle, fontSize: "1rem" }}>—</span>;
    }
    return value;
  };

  return (
    <Band theme={theme}>
      <SectionHeading theme={theme} heading={data.heading} />
      <div style={{ overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            minWidth: "34rem",
            borderCollapse: "collapse",
            fontSize: "0.87rem",
          }}
        >
          <thead>
            <tr>
              <th style={{ textAlign: "left", padding: "0.75rem 0.9rem" }} />
              {data.columns.map((column, index) => (
                <th
                  key={column}
                  style={{
                    textAlign: "center",
                    padding: "0.75rem 0.9rem",
                    fontWeight: 650,
                    color: index === 0 ? accentText(theme) : theme.muted,
                    borderBottom: `1px solid ${theme.hairline}`,
                  }}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={row.label}>
                <td
                  style={{
                    padding: "0.75rem 0.9rem",
                    borderBottom: `1px solid ${theme.hairline}`,
                    color: theme.muted,
                  }}
                >
                  {row.label}
                </td>
                {row.values.map((value, index) => (
                  <td
                    key={`${row.label}-${index}`}
                    style={{
                      textAlign: "center",
                      padding: "0.75rem 0.9rem",
                      borderBottom: `1px solid ${theme.hairline}`,
                      backgroundColor: index === 0 ? theme.surface : "transparent",
                      fontWeight: index === 0 ? 570 : 400,
                    }}
                  >
                    {cell(value)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Band>
  );
}

/* ------------------------------------------------------------- dashboard */

export function DashboardSection({
  data,
  theme,
}: {
  data: z.infer<typeof dashboardSection>;
  theme: PreviewTheme;
}) {
  return (
    <Band theme={theme} tint>
      <SectionHeading theme={theme} heading={data.heading} align="left" />
      <div style={{ ...grid(4, theme.space.gap), marginBottom: theme.space.gap }}>
        {data.cards.map((card) => (
          <Card key={card.label} theme={theme}>
            <p style={{ color: theme.subtle, fontSize: "0.75rem" }}>{card.label}</p>
            <p
              style={{
                marginTop: "0.35rem",
                fontSize: "1.6rem",
                fontWeight: 690,
                letterSpacing: "-0.025em",
              }}
            >
              {card.value}
            </p>
            {card.delta ? (
              <p
                style={{
                  marginTop: "0.2rem",
                  fontSize: "0.76rem",
                  color:
                    card.trend === "up"
                      ? "#16a34a"
                      : card.trend === "down"
                        ? "#dc2626"
                        : theme.subtle,
                }}
              >
                {card.trend === "up" ? "▲" : card.trend === "down" ? "▼" : "→"}{" "}
                {card.delta}
              </p>
            ) : null}
          </Card>
        ))}
      </div>
      <div style={grid(data.panels.length >= 2 ? 2 : 1, theme.space.gap)}>
        {data.panels.map((panel) => (
          <Card key={panel.title} theme={theme}>
            <h3 style={{ fontSize: "0.88rem", fontWeight: 620, marginBottom: "1rem" }}>
              {panel.title}
            </h3>
            {panel.kind === "bar" ? <BarChart panel={panel} theme={theme} /> : null}
            {panel.kind === "line" ? <LineChart panel={panel} theme={theme} /> : null}
            {panel.kind === "list" || panel.kind === "table" ? (
              <div style={{ display: "grid", gap: "0.6rem" }}>
                {panel.rows.map((row) => (
                  <div
                    key={row.label}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "1rem",
                      paddingBottom: "0.6rem",
                      borderBottom: `1px solid ${theme.hairline}`,
                    }}
                  >
                    <div>
                      <p style={{ fontSize: "0.85rem", fontWeight: 550 }}>{row.label}</p>
                      <p style={{ color: theme.subtle, fontSize: "0.76rem" }}>
                        {row.detail}
                      </p>
                    </div>
                    {row.status ? (
                      <span
                        style={{
                          border: `1px solid ${theme.hairline}`,
                          borderRadius: theme.radius.pill,
                          padding: "0.15rem 0.55rem",
                          fontSize: "0.7rem",
                          color: theme.muted,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {row.status}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </Card>
        ))}
      </div>
    </Band>
  );
}

type Panel = z.infer<typeof dashboardSection>["panels"][number];

function BarChart({ panel, theme }: { panel: Panel; theme: PreviewTheme }) {
  const max = Math.max(...panel.series.map((point) => point.value), 1);
  return (
    <div style={{ display: "grid", gap: "0.55rem" }}>
      {panel.series.map((point) => (
        <div key={point.label} style={{ display: "grid", gap: "0.25rem" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "0.76rem",
              color: theme.muted,
            }}
          >
            <span>{point.label}</span>
            <span>{point.value.toLocaleString()}</span>
          </div>
          <div
            style={{
              height: 7,
              borderRadius: 999,
              backgroundColor: theme.surfaceAlt,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${(point.value / max) * 100}%`,
                height: "100%",
                borderRadius: 999,
                backgroundColor: theme.primary,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function LineChart({ panel, theme }: { panel: Panel; theme: PreviewTheme }) {
  const values = panel.series.map((point) => point.value);
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const width = 100;
  const height = 38;

  const points = values.map((value, index) => {
    const x = (index / Math.max(values.length - 1, 1)) * width;
    const y = height - ((value - min) / range) * height;
    return [x, y] as const;
  });

  const path = points
    .map(([x, y], index) => `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`)
    .join(" ");
  const area = `${path} L ${width} ${height} L 0 ${height} Z`;

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        style={{ width: "100%", height: "7rem", display: "block", overflow: "visible" }}
        role="img"
        aria-label={panel.title}
      >
        <path d={area} fill={theme.primary} opacity={0.12} />
        <path
          d={path}
          fill="none"
          stroke={theme.primary}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: "0.5rem",
          color: theme.subtle,
          fontSize: "0.7rem",
        }}
      >
        <span>{panel.series[0]?.label}</span>
        <span>{panel.series[panel.series.length - 1]?.label}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ form */

export function FormSection({
  data,
  theme,
}: {
  data: z.infer<typeof formSection>;
  theme: PreviewTheme;
}) {
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const missing: Record<string, boolean> = {};
    for (const field of data.fields) {
      if (field.required && !String(values.get(field.name) ?? "").trim()) {
        missing[field.name] = true;
      }
    }
    setErrors(missing);
    if (Object.keys(missing).length === 0) setSubmitted(true);
  }

  const control = {
    width: "100%",
    backgroundColor: theme.bg,
    color: theme.text,
    border: `1px solid ${theme.hairline}`,
    borderRadius: theme.radius.control,
    padding: "0.6rem 0.75rem",
    fontSize: "0.88rem",
    font: "inherit",
  } as const;

  return (
    <Band theme={theme}>
      <div style={{ maxWidth: "34rem", marginInline: "auto" }}>
        <SectionHeading
          theme={theme}
          heading={data.heading}
          subheading={data.description}
        />
        {submitted ? (
          <Card theme={theme} style={{ textAlign: "center", padding: "2rem" }}>
            <span
              style={{
                display: "grid",
                placeItems: "center",
                width: 40,
                height: 40,
                borderRadius: 999,
                backgroundColor: theme.primary,
                color: theme.onPrimary,
                marginInline: "auto",
                fontSize: "1.1rem",
              }}
            >
              ✓
            </span>
            <p style={{ marginTop: "1rem", fontSize: "0.95rem", lineHeight: 1.6 }}>
              {data.successMessage}
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              style={{
                marginTop: "1rem",
                background: "none",
                border: "none",
                color: accentText(theme),
                font: "inherit",
                fontSize: "0.83rem",
                cursor: "pointer",
                textDecoration: "underline",
              }}
            >
              Submit another
            </button>
          </Card>
        ) : (
          <form onSubmit={handleSubmit} noValidate style={{ display: "grid", gap: "0.9rem" }}>
            {data.fields.map((field) => (
              <label key={field.name} style={{ display: "grid", gap: "0.35rem" }}>
                <span style={{ fontSize: "0.82rem", fontWeight: 550 }}>
                  {field.label}
                  {field.required ? (
                    <span style={{ color: accentText(theme) }}> *</span>
                  ) : null}
                </span>
                {field.kind === "textarea" ? (
                  <textarea
                    name={field.name}
                    rows={4}
                    placeholder={field.placeholder}
                    style={{ ...control, resize: "vertical" }}
                  />
                ) : field.kind === "select" ? (
                  <select name={field.name} style={control} defaultValue="">
                    <option value="" disabled>
                      {field.placeholder || "Select…"}
                    </option>
                    {field.options.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    name={field.name}
                    type={field.kind === "number" ? "number" : field.kind}
                    placeholder={field.placeholder}
                    style={control}
                  />
                )}
                {errors[field.name] ? (
                  <span style={{ color: "#f87171", fontSize: "0.75rem" }}>
                    {field.label} is required.
                  </span>
                ) : null}
              </label>
            ))}
            <button
              type="submit"
              style={{
                marginTop: "0.35rem",
                appearance: "none",
                border: "none",
                backgroundColor: theme.primary,
                color: theme.onPrimary,
                borderRadius: theme.radius.pill,
                padding: "0.7rem 1.35rem",
                fontSize: "0.9rem",
                fontWeight: 620,
                cursor: "pointer",
              }}
            >
              {data.submitLabel}
            </button>
          </form>
        )}
      </div>
    </Band>
  );
}

/* ------------------------------------------------------------------ chat */

type ChatMessage = { role: "user" | "assistant"; content: string };

/**
 * The generated product's own assistant, running for real.
 *
 * The persona the concept wrote for itself becomes the system instruction on
 * the server, so this answers as the product would — which is the difference
 * between a prototype you can try and a screenshot of one.
 */
export function ChatSection({
  data,
  theme,
  projectId,
  route,
}: {
  data: z.infer<typeof chatSection>;
  theme: PreviewTheme;
  projectId: string;
  route: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages.length, pending]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || pending) return;

    const next = [...messages, { role: "user" as const, content }];
    setMessages(next);
    setDraft("");
    setPending(true);
    setError(null);

    try {
      const result = await apiFetch<{ reply: string }>(
        `/api/projects/${projectId}/preview-chat`,
        { method: "POST", json: { route, messages: next } },
      );
      setMessages((current) => [
        ...current,
        { role: "assistant", content: result.reply },
      ]);
    } catch (caught) {
      setMessages((current) => current.slice(0, -1));
      setDraft(content);
      setError(
        caught instanceof ApiError ? caught.message : "That message didn't send.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Band theme={theme}>
      <SectionHeading
        theme={theme}
        heading={data.heading}
        subheading={data.description}
      />
      <Card
        theme={theme}
        style={{ padding: 0, maxWidth: "44rem", marginInline: "auto", overflow: "hidden" }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.6rem",
            padding: "0.8rem 1rem",
            borderBottom: `1px solid ${theme.hairline}`,
          }}
        >
          <span
            style={{
              width: 26,
              height: 26,
              borderRadius: 999,
              background: `linear-gradient(135deg, ${theme.primary}, ${theme.accent})`,
            }}
          />
          <span style={{ fontSize: "0.87rem", fontWeight: 620 }}>
            {data.assistantName}
          </span>
          <span
            style={{
              marginLeft: "auto",
              fontSize: "0.68rem",
              color: theme.subtle,
              border: `1px solid ${theme.hairline}`,
              borderRadius: 999,
              padding: "0.1rem 0.5rem",
            }}
          >
            live
          </span>
        </div>

        <div
          ref={scrollRef}
          style={{
            minHeight: "16rem",
            maxHeight: "26rem",
            overflowY: "auto",
            padding: "1rem",
            display: "grid",
            gap: "0.65rem",
            alignContent: "start",
          }}
        >
          {messages.length === 0 && !pending ? (
            <div style={{ display: "grid", gap: "0.5rem" }}>
              <p style={{ color: theme.subtle, fontSize: "0.82rem" }}>
                Try asking:
              </p>
              {data.suggestedPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => send(prompt)}
                  style={{
                    textAlign: "left",
                    border: `1px solid ${theme.hairline}`,
                    backgroundColor: theme.surfaceAlt,
                    color: theme.text,
                    borderRadius: theme.radius.control,
                    padding: "0.55rem 0.75rem",
                    fontSize: "0.83rem",
                    font: "inherit",
                    cursor: "pointer",
                  }}
                >
                  {prompt}
                </button>
              ))}
            </div>
          ) : null}

          {messages.map((message, index) => (
            <div
              key={index}
              style={{
                maxWidth: "88%",
                marginLeft: message.role === "user" ? "auto" : undefined,
                backgroundColor:
                  message.role === "user" ? theme.primary : theme.surfaceAlt,
                color: message.role === "user" ? theme.onPrimary : theme.text,
                borderRadius: theme.radius.control,
                padding: "0.6rem 0.85rem",
                fontSize: "0.86rem",
                lineHeight: 1.6,
                whiteSpace: "pre-wrap",
              }}
            >
              {message.content}
            </div>
          ))}

          {pending ? (
            <div
              style={{
                width: "fit-content",
                backgroundColor: theme.surfaceAlt,
                borderRadius: theme.radius.control,
                padding: "0.6rem 0.85rem",
                fontSize: "0.86rem",
                color: theme.subtle,
              }}
            >
              {data.assistantName} is typing…
            </div>
          ) : null}
        </div>

        <div style={{ borderTop: `1px solid ${theme.hairline}`, padding: "0.7rem" }}>
          {error ? (
            <p style={{ color: "#f87171", fontSize: "0.78rem", marginBottom: "0.5rem" }}>
              {error}
            </p>
          ) : null}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void send(draft);
            }}
            style={{ display: "flex", gap: "0.5rem" }}
          >
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={data.placeholder}
              disabled={pending}
              style={{
                flex: 1,
                backgroundColor: theme.bg,
                color: theme.text,
                border: `1px solid ${theme.hairline}`,
                borderRadius: theme.radius.pill,
                padding: "0.6rem 0.9rem",
                fontSize: "0.86rem",
                font: "inherit",
              }}
            />
            <button
              type="submit"
              disabled={pending || !draft.trim()}
              style={{
                appearance: "none",
                border: "none",
                backgroundColor: theme.primary,
                color: theme.onPrimary,
                borderRadius: theme.radius.pill,
                padding: "0.6rem 1.1rem",
                fontSize: "0.86rem",
                fontWeight: 620,
                cursor: pending || !draft.trim() ? "default" : "pointer",
                opacity: pending || !draft.trim() ? 0.5 : 1,
              }}
            >
              Send
            </button>
          </form>
        </div>
      </Card>
    </Band>
  );
}
