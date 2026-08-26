"use client";

import { useMemo, useRef, useState } from "react";

import type { Blueprint } from "@/lib/ai/schemas";
import { buildTheme } from "@/components/preview/theme";
import { SectionRenderer } from "@/components/preview/section-renderer";

/**
 * Runs a generated concept as a navigable prototype.
 *
 * The concept decides its own pages, the order of its sections and its
 * palette; this only provides routing and the browser chrome around it. Two
 * different products therefore render as two different products, not one
 * template with different words.
 */
export function ConceptPreview({
  blueprint,
  projectId,
  fullscreen = false,
}: {
  blueprint: Blueprint;
  projectId: string;
  /** Fills the viewport instead of sitting in the workspace column. */
  fullscreen?: boolean;
}) {
  const theme = useMemo(() => buildTheme(blueprint.uiDirection), [blueprint.uiDirection]);
  const routes = useMemo(() => blueprint.pages.map((page) => page.route), [blueprint.pages]);

  const frameRef = useRef<HTMLDivElement>(null);
  const [requestedRoute, setRoute] = useState(() => routes[0] ?? "/");

  // A refinement can delete the page being viewed, so the active route is
  // derived rather than stored — no effect, no flash of a dead page.
  const route = routes.includes(requestedRoute) ? requestedRoute : (routes[0] ?? "/");
  const page = blueprint.pages.find((candidate) => candidate.route === route);

  function navigate(target: string) {
    if (!routes.includes(target)) return;
    setRoute(target);
    // Jump to the top of this prototype, not the dashboard and not another
    // instance of the preview — a ref keeps it unambiguous.
    frameRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (!page) {
    return (
      <div className="rounded-card border border-dashed border-ink-700 bg-ink-900/40 px-6 py-14 text-center">
        <p className="text-[14px] text-mist-400">This concept has no pages yet.</p>
      </div>
    );
  }

  return (
    <div
      className={`overflow-hidden border border-ink-700 bg-ink-900 ${
        fullscreen ? "h-full rounded-xl" : "rounded-card"
      }`}
    >
      {/* Browser chrome — makes it read as a running product, and shows the route */}
      <div className="flex items-center gap-3 border-b border-ink-800 bg-ink-850 px-3 py-2">
        <div className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-ink-600" />
          <span className="size-2.5 rounded-full bg-ink-600" />
          <span className="size-2.5 rounded-full bg-ink-600" />
        </div>
        <div className="mx-auto flex max-w-full items-center gap-2 truncate rounded-md bg-ink-900 px-3 py-1 font-mono text-[11px] text-mist-500">
          {blueprint.productName.toLowerCase().replace(/[^a-z0-9]+/g, "")}.com
          <span className="text-mist-400">{route}</span>
        </div>
      </div>

      <div
        ref={frameRef}
        className={`thin-scroll overflow-y-auto ${
          fullscreen ? "h-[calc(100dvh-6.5rem)]" : "max-h-[min(78vh,60rem)]"
        }`}
        style={{ backgroundColor: theme.bg, color: theme.text }}
      >
        {/* Product nav — every item routes */}
        <header
          style={{
            position: "sticky",
            top: 0,
            zIndex: 10,
            display: "flex",
            alignItems: "center",
            gap: "1.5rem",
            flexWrap: "wrap",
            padding: "0.9rem clamp(1.25rem, 5vw, 3.5rem)",
            backgroundColor: theme.bg,
            borderBottom: `1px solid ${theme.hairline}`,
          }}
        >
          <button
            type="button"
            onClick={() => navigate(routes.includes("/") ? "/" : routes[0])}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              background: "none",
              border: "none",
              color: theme.text,
              font: "inherit",
              fontSize: "1rem",
              fontWeight: 660,
              letterSpacing: "-0.015em",
              cursor: "pointer",
              padding: 0,
            }}
          >
            <span
              style={{
                width: 20,
                height: 20,
                borderRadius: theme.radius.control,
                background: `linear-gradient(135deg, ${theme.primary}, ${theme.accent})`,
              }}
            />
            {blueprint.productName}
          </button>

          <nav style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
            {blueprint.navigation.map((item) => {
              const active = item.href === route;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => navigate(item.href)}
                  style={{
                    background: active ? theme.surface : "none",
                    border: "none",
                    borderRadius: theme.radius.control,
                    color: active ? theme.text : theme.muted,
                    font: "inherit",
                    fontSize: "0.85rem",
                    fontWeight: active ? 600 : 500,
                    padding: "0.35rem 0.7rem",
                    cursor: "pointer",
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </header>

        {page.sections.length === 0 ? (
          <div style={{ padding: "5rem 2rem", textAlign: "center", color: theme.muted }}>
            <p style={{ fontSize: "0.95rem" }}>
              This page didn&apos;t generate. Ask for it again in the chat and it will
              be rebuilt.
            </p>
          </div>
        ) : (
          page.sections.map((section, index) => (
            <SectionRenderer
              key={`${route}-${section.type}-${index}`}
              section={section}
              theme={theme}
              projectId={projectId}
              route={route}
              navigate={navigate}
            />
          ))
        )}

        <footer
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.75rem",
            justifyContent: "space-between",
            padding: "1.5rem clamp(1.25rem, 5vw, 3.5rem)",
            borderTop: `1px solid ${theme.hairline}`,
            color: theme.subtle,
            fontSize: "0.78rem",
          }}
        >
          <span>
            © {new Date().getFullYear()} {blueprint.productName}
          </span>
          <span>{blueprint.tagline}</span>
        </footer>
      </div>
    </div>
  );
}
