"use client";

import type {
  ctaSection,
  featureGridSection,
  featureSplitSection,
  gallerySection,
  heroSection,
  logoWallSection,
  pricingSection,
  proseSection,
  statsSection,
  stepsSection,
  testimonialsSection,
  timelineSection,
} from "@/lib/ai/sections";
import type { z } from "zod";

import { accentText, type PreviewTheme } from "@/components/preview/theme";
import {
  Band,
  Card,
  Cta,
  Pill,
  SectionHeading,
  grid,
} from "@/components/preview/sections/primitives";

type Nav = (route: string) => void;

/* ------------------------------------------------------------------ hero */

export function HeroSection({
  data,
  theme,
  navigate,
}: {
  data: z.infer<typeof heroSection>;
  theme: PreviewTheme;
  navigate: Nav;
}) {
  const copy = (
    <>
      {data.eyebrow ? (
        <span
          style={{
            display: "inline-block",
            color: accentText(theme),
            backgroundColor: theme.surface,
            border: `1px solid ${theme.hairline}`,
            borderRadius: theme.radius.pill,
            padding: "0.3rem 0.8rem",
            fontSize: "0.7rem",
            fontWeight: 600,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            marginBottom: "1.25rem",
          }}
        >
          {data.eyebrow}
        </span>
      ) : null}
      <h1
        style={{
          fontSize:
            data.layout === "minimal"
              ? "clamp(1.9rem, 4vw, 2.8rem)"
              : "clamp(2.1rem, 5.2vw, 3.5rem)",
          fontWeight: 680,
          letterSpacing: "-0.03em",
          lineHeight: 1.08,
          textWrap: "balance",
        }}
      >
        {data.headline}
      </h1>
      <p
        style={{
          marginTop: "1.1rem",
          color: theme.muted,
          fontSize: "clamp(0.95rem, 1.5vw, 1.08rem)",
          lineHeight: 1.65,
          maxWidth: "34rem",
          marginInline: data.layout === "split" ? undefined : "auto",
        }}
      >
        {data.subheadline}
      </p>
      <div
        style={{
          marginTop: "1.9rem",
          display: "flex",
          gap: "0.65rem",
          flexWrap: "wrap",
          justifyContent: data.layout === "split" ? "flex-start" : "center",
        }}
      >
        <Cta
          theme={theme}
          label={data.primaryCta}
          onClick={data.primaryCtaHref ? () => navigate(data.primaryCtaHref) : undefined}
        />
        <Cta
          theme={theme}
          label={data.secondaryCta}
          variant="secondary"
          onClick={
            data.secondaryCtaHref ? () => navigate(data.secondaryCtaHref) : undefined
          }
        />
      </div>
    </>
  );

  const visual = <HeroVisual data={data} theme={theme} />;

  return (
    <Band theme={theme} style={{ paddingBlock: `calc(${theme.space.section} * 1.15)` }}>
      {data.layout === "split" ? (
        <div
          style={{
            display: "grid",
            gap: "2.5rem",
            gridTemplateColumns: "repeat(auto-fit, minmax(19rem, 1fr))",
            alignItems: "center",
          }}
        >
          <div>{copy}</div>
          {visual}
        </div>
      ) : (
        <div style={{ textAlign: "center" }}>
          {copy}
          {data.visual !== "none" ? (
            <div style={{ marginTop: "2.75rem", textAlign: "left" }}>{visual}</div>
          ) : null}
        </div>
      )}
    </Band>
  );
}

function HeroVisual({
  data,
  theme,
}: {
  data: z.infer<typeof heroSection>;
  theme: PreviewTheme;
}) {
  if (data.visual === "none") return null;

  if (data.visual === "metricBand") {
    return (
      <div style={grid(3, theme.space.gap)}>
        {data.metrics.map((metric) => (
          <Card key={metric.label} theme={theme}>
            <p style={{ fontSize: "1.75rem", fontWeight: 680, letterSpacing: "-0.02em" }}>
              {metric.value}
            </p>
            <p style={{ marginTop: "0.3rem", color: theme.muted, fontSize: "0.82rem" }}>
              {metric.label}
            </p>
          </Card>
        ))}
      </div>
    );
  }

  if (data.visual === "codeSample") {
    return (
      <pre
        style={{
          backgroundColor: theme.surface,
          border: `1px solid ${theme.hairline}`,
          borderRadius: theme.radius.card,
          padding: "1.1rem",
          fontSize: "0.78rem",
          lineHeight: 1.65,
          overflowX: "auto",
          fontFamily: "var(--font-mono), ui-monospace, monospace",
          color: theme.text,
        }}
      >
        {data.codeSample || "// no sample provided"}
      </pre>
    );
  }

  if (data.visual === "chatPreview") {
    return (
      <Card theme={theme} style={{ padding: "1rem", display: "grid", gap: "0.6rem" }}>
        <div
          style={{
            marginLeft: "auto",
            maxWidth: "80%",
            backgroundColor: theme.primary,
            color: theme.onPrimary,
            borderRadius: theme.radius.control,
            padding: "0.55rem 0.8rem",
            fontSize: "0.82rem",
          }}
        >
          {data.subheadline.slice(0, 70)}
        </div>
        <div
          style={{
            maxWidth: "88%",
            backgroundColor: theme.surfaceAlt,
            borderRadius: theme.radius.control,
            padding: "0.55rem 0.8rem",
            fontSize: "0.82rem",
            color: theme.muted,
          }}
        >
          {data.headline}
        </div>
      </Card>
    );
  }

  // appMockup
  return (
    <Card theme={theme} style={{ padding: 0, overflow: "hidden" }}>
      <div
        style={{
          display: "flex",
          gap: "0.35rem",
          padding: "0.6rem 0.8rem",
          borderBottom: `1px solid ${theme.hairline}`,
        }}
      >
        {[0, 1, 2].map((dot) => (
          <span
            key={dot}
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              backgroundColor: theme.hairline,
            }}
          />
        ))}
      </div>
      <div style={{ padding: "1rem", display: "grid", gap: "0.6rem" }}>
        {[92, 74, 60, 84, 45].map((width, index) => (
          <div
            key={index}
            style={{
              height: index === 0 ? 14 : 9,
              width: `${width}%`,
              borderRadius: 999,
              backgroundColor: index === 0 ? theme.primary : theme.surfaceAlt,
              opacity: index === 0 ? 0.9 : 1,
            }}
          />
        ))}
      </div>
    </Card>
  );
}

/* ---------------------------------------------------------- feature grid */

export function FeatureGridSection({
  data,
  theme,
}: {
  data: z.infer<typeof featureGridSection>;
  theme: PreviewTheme;
}) {
  return (
    <Band theme={theme}>
      <SectionHeading
        theme={theme}
        heading={data.heading}
        subheading={data.subheading}
      />
      <div style={grid(data.columns, theme.space.gap)}>
        {data.items.map((item) => (
          <Card key={item.name} theme={theme}>
            <span style={{ fontSize: "1.35rem" }} aria-hidden="true">
              {item.icon}
            </span>
            <h3 style={{ marginTop: "0.7rem", fontSize: "0.98rem", fontWeight: 620 }}>
              {item.name}
            </h3>
            <p
              style={{
                marginTop: "0.45rem",
                color: theme.muted,
                fontSize: "0.86rem",
                lineHeight: 1.6,
              }}
            >
              {item.description}
            </p>
          </Card>
        ))}
      </div>
    </Band>
  );
}

/* --------------------------------------------------------- feature split */

export function FeatureSplitSection({
  data,
  theme,
}: {
  data: z.infer<typeof featureSplitSection>;
  theme: PreviewTheme;
}) {
  return (
    <Band theme={theme}>
      {data.heading ? (
        <SectionHeading theme={theme} heading={data.heading} />
      ) : null}
      <div style={{ display: "grid", gap: "3rem" }}>
        {data.items.map((item, index) => (
          <div
            key={item.name}
            style={{
              display: "grid",
              gap: "2rem",
              gridTemplateColumns: "repeat(auto-fit, minmax(18rem, 1fr))",
              alignItems: "center",
              direction: index % 2 === 1 ? "rtl" : "ltr",
            }}
          >
            <div style={{ direction: "ltr" }}>
              <h3
                style={{
                  fontSize: "1.25rem",
                  fontWeight: 650,
                  letterSpacing: "-0.015em",
                }}
              >
                {item.name}
              </h3>
              <p
                style={{
                  marginTop: "0.6rem",
                  color: theme.muted,
                  fontSize: "0.92rem",
                  lineHeight: 1.65,
                }}
              >
                {item.description}
              </p>
              <ul style={{ marginTop: "1rem", display: "grid", gap: "0.5rem" }}>
                {item.bullets.map((bullet) => (
                  <li
                    key={bullet}
                    style={{
                      display: "flex",
                      gap: "0.6rem",
                      fontSize: "0.86rem",
                      lineHeight: 1.5,
                    }}
                  >
                    <span style={{ color: accentText(theme) }}>—</span>
                    {bullet}
                  </li>
                ))}
              </ul>
            </div>
            <div style={{ direction: "ltr" }}>
              <SplitMedia kind={item.media} theme={theme} bullets={item.bullets} />
            </div>
          </div>
        ))}
      </div>
    </Band>
  );
}

function SplitMedia({
  kind,
  theme,
  bullets,
}: {
  kind: z.infer<typeof featureSplitSection>["items"][number]["media"];
  theme: PreviewTheme;
  bullets: string[];
}) {
  if (kind === "chart") {
    const bars = [48, 72, 61, 88, 76];
    return (
      <Card theme={theme}>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: "0.6rem",
            height: "9rem",
          }}
        >
          {bars.map((height, index) => (
            <div
              key={index}
              style={{
                flex: 1,
                height: `${height}%`,
                borderRadius: `${theme.radius.control} ${theme.radius.control} 2px 2px`,
                backgroundColor: index === 3 ? theme.primary : theme.surfaceAlt,
              }}
            />
          ))}
        </div>
      </Card>
    );
  }

  if (kind === "checklist") {
    return (
      <Card theme={theme}>
        <div style={{ display: "grid", gap: "0.7rem" }}>
          {bullets.map((bullet) => (
            <div
              key={bullet}
              style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}
            >
              <span
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 999,
                  backgroundColor: theme.primary,
                  color: theme.onPrimary,
                  fontSize: "0.65rem",
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                ✓
              </span>
              <span style={{ fontSize: "0.84rem", color: theme.muted }}>{bullet}</span>
            </div>
          ))}
        </div>
      </Card>
    );
  }

  if (kind === "conversation") {
    return (
      <Card theme={theme} style={{ display: "grid", gap: "0.55rem" }}>
        {bullets.slice(0, 3).map((bullet, index) => (
          <div
            key={bullet}
            style={{
              maxWidth: "85%",
              marginLeft: index % 2 === 0 ? undefined : "auto",
              backgroundColor: index % 2 === 0 ? theme.surfaceAlt : theme.primary,
              color: index % 2 === 0 ? theme.text : theme.onPrimary,
              borderRadius: theme.radius.control,
              padding: "0.5rem 0.75rem",
              fontSize: "0.8rem",
              lineHeight: 1.5,
            }}
          >
            {bullet}
          </div>
        ))}
      </Card>
    );
  }

  return (
    <Card theme={theme}>
      <div style={{ display: "grid", gap: "0.55rem" }}>
        {[100, 82, 66, 90].map((width, index) => (
          <div
            key={index}
            style={{
              height: index === 0 ? 12 : 8,
              width: `${width}%`,
              borderRadius: 999,
              backgroundColor: index === 0 ? theme.primary : theme.surfaceAlt,
            }}
          />
        ))}
      </div>
    </Card>
  );
}

/* ----------------------------------------------------------------- steps */

export function StepsSection({
  data,
  theme,
}: {
  data: z.infer<typeof stepsSection>;
  theme: PreviewTheme;
}) {
  return (
    <Band theme={theme} tint>
      <SectionHeading
        theme={theme}
        heading={data.heading}
        subheading={data.subheading}
      />
      <div style={grid(3, theme.space.gap)}>
        {data.items.map((item, index) => (
          <div key={item.title}>
            <span
              style={{
                display: "grid",
                placeItems: "center",
                width: 34,
                height: 34,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.primary,
                color: theme.onPrimary,
                fontSize: "0.85rem",
                fontWeight: 680,
              }}
            >
              {index + 1}
            </span>
            <h3 style={{ marginTop: "0.85rem", fontSize: "0.98rem", fontWeight: 620 }}>
              {item.title}
            </h3>
            <p
              style={{
                marginTop: "0.4rem",
                color: theme.muted,
                fontSize: "0.86rem",
                lineHeight: 1.6,
              }}
            >
              {item.description}
            </p>
          </div>
        ))}
      </div>
    </Band>
  );
}

/* ----------------------------------------------------------------- stats */

export function StatsSection({
  data,
  theme,
}: {
  data: z.infer<typeof statsSection>;
  theme: PreviewTheme;
}) {
  return (
    <Band theme={theme} tint>
      {data.heading ? <SectionHeading theme={theme} heading={data.heading} /> : null}
      <div style={grid(4, theme.space.gap)}>
        {data.items.map((item) => (
          <div key={item.label} style={{ textAlign: "center" }}>
            <p
              style={{
                fontSize: "clamp(1.8rem, 4vw, 2.6rem)",
                fontWeight: 700,
                letterSpacing: "-0.03em",
                color: accentText(theme),
              }}
            >
              {item.value}
            </p>
            <p style={{ marginTop: "0.35rem", fontSize: "0.88rem", fontWeight: 550 }}>
              {item.label}
            </p>
            {item.detail ? (
              <p style={{ marginTop: "0.2rem", color: theme.subtle, fontSize: "0.78rem" }}>
                {item.detail}
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </Band>
  );
}

/* ---------------------------------------------------------- testimonials */

export function TestimonialsSection({
  data,
  theme,
}: {
  data: z.infer<typeof testimonialsSection>;
  theme: PreviewTheme;
}) {
  return (
    <Band theme={theme}>
      {data.heading ? <SectionHeading theme={theme} heading={data.heading} /> : null}
      <div style={grid(data.items.length >= 3 ? 3 : 2, theme.space.gap)}>
        {data.items.map((item) => (
          <Card key={item.author} theme={theme}>
            <p style={{ fontSize: "0.95rem", lineHeight: 1.65 }}>
              &ldquo;{item.quote}&rdquo;
            </p>
            <p style={{ marginTop: "1rem", fontSize: "0.85rem", fontWeight: 600 }}>
              {item.author}
            </p>
            <p style={{ color: theme.subtle, fontSize: "0.78rem" }}>{item.role}</p>
          </Card>
        ))}
      </div>
    </Band>
  );
}

/* ------------------------------------------------------------- logo wall */

export function LogoWallSection({
  data,
  theme,
}: {
  data: z.infer<typeof logoWallSection>;
  theme: PreviewTheme;
}) {
  return (
    <Band theme={theme} style={{ paddingBlock: "2.5rem" }}>
      <p
        style={{
          textAlign: "center",
          color: theme.subtle,
          fontSize: "0.75rem",
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          marginBottom: "1.25rem",
        }}
      >
        {data.heading}
      </p>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "2rem",
        }}
      >
        {data.names.map((name) => (
          <span
            key={name}
            style={{
              fontSize: "1rem",
              fontWeight: 620,
              letterSpacing: "-0.01em",
              color: theme.muted,
              opacity: 0.75,
            }}
          >
            {name}
          </span>
        ))}
      </div>
    </Band>
  );
}

/* --------------------------------------------------------------- pricing */

export function PricingSection({
  data,
  theme,
}: {
  data: z.infer<typeof pricingSection>;
  theme: PreviewTheme;
}) {
  return (
    <Band theme={theme}>
      <SectionHeading
        theme={theme}
        heading={data.heading}
        subheading={data.subheading}
      />
      <div style={grid(data.tiers.length >= 3 ? 3 : 2, theme.space.gap)}>
        {data.tiers.map((tier) => (
          <Card key={tier.tier} theme={theme} featured={tier.featured}>
            {tier.featured ? (
              <span
                style={{
                  display: "inline-block",
                  backgroundColor: theme.primary,
                  color: theme.onPrimary,
                  borderRadius: theme.radius.pill,
                  padding: "0.15rem 0.55rem",
                  fontSize: "0.65rem",
                  fontWeight: 700,
                  marginBottom: "0.6rem",
                }}
              >
                Most popular
              </span>
            ) : null}
            <h3 style={{ fontSize: "0.95rem", fontWeight: 620 }}>{tier.tier}</h3>
            <p style={{ marginTop: "0.65rem" }}>
              <span
                style={{
                  fontSize: "1.9rem",
                  fontWeight: 700,
                  letterSpacing: "-0.03em",
                }}
              >
                {tier.price}
              </span>
              <span style={{ color: theme.subtle, fontSize: "0.8rem" }}>
                {tier.cadence}
              </span>
            </p>
            <p
              style={{
                marginTop: "0.5rem",
                color: theme.muted,
                fontSize: "0.84rem",
                lineHeight: 1.55,
              }}
            >
              {tier.blurb}
            </p>
            <div style={{ marginTop: "1.1rem" }}>
              <Cta
                theme={theme}
                label={tier.cta}
                variant={tier.featured ? "primary" : "secondary"}
              />
            </div>
            <ul style={{ marginTop: "1.1rem", display: "grid", gap: "0.5rem" }}>
              {tier.highlights.map((highlight) => (
                <li
                  key={highlight}
                  style={{ display: "flex", gap: "0.55rem", fontSize: "0.84rem" }}
                >
                  <span style={{ color: accentText(theme) }}>✓</span>
                  {highlight}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </Band>
  );
}

/* ------------------------------------------------------------------- cta */

export function CtaSection({
  data,
  theme,
  navigate,
}: {
  data: z.infer<typeof ctaSection>;
  theme: PreviewTheme;
  navigate: Nav;
}) {
  return (
    <Band theme={theme}>
      <div
        style={{
          backgroundColor: theme.surface,
          border: `1px solid ${theme.hairline}`,
          borderRadius: theme.radius.card,
          padding: "clamp(2rem, 5vw, 3.5rem)",
          textAlign: "center",
        }}
      >
        <h2
          style={{
            fontSize: "clamp(1.5rem, 3.2vw, 2.1rem)",
            fontWeight: 680,
            letterSpacing: "-0.025em",
            lineHeight: 1.15,
            textWrap: "balance",
          }}
        >
          {data.headline}
        </h2>
        <p
          style={{
            marginTop: "0.85rem",
            marginInline: "auto",
            maxWidth: "34rem",
            color: theme.muted,
            fontSize: "0.95rem",
            lineHeight: 1.6,
          }}
        >
          {data.body}
        </p>
        <div
          style={{
            marginTop: "1.75rem",
            display: "flex",
            gap: "0.65rem",
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          <Cta
            theme={theme}
            label={data.primaryCta}
            onClick={
              data.primaryCtaHref ? () => navigate(data.primaryCtaHref) : undefined
            }
          />
          <Cta theme={theme} label={data.secondaryCta} variant="secondary" />
        </div>
      </div>
    </Band>
  );
}

/* --------------------------------------------------------------- gallery */

export function GallerySection({
  data,
  theme,
}: {
  data: z.infer<typeof gallerySection>;
  theme: PreviewTheme;
}) {
  return (
    <Band theme={theme}>
      <SectionHeading theme={theme} heading={data.heading} />
      <div style={grid(3, theme.space.gap)}>
        {data.items.map((item) => (
          <Card key={item.title} theme={theme} style={{ padding: 0, overflow: "hidden" }}>
            <div
              style={{
                height: "8rem",
                background: `linear-gradient(135deg, ${theme.primary}, ${theme.accent})`,
                opacity: 0.85,
              }}
            />
            <div style={{ padding: "1rem" }}>
              {item.tag ? <Pill theme={theme}>{item.tag}</Pill> : null}
              <h3 style={{ marginTop: "0.6rem", fontSize: "0.95rem", fontWeight: 620 }}>
                {item.title}
              </h3>
              <p
                style={{
                  marginTop: "0.35rem",
                  color: theme.muted,
                  fontSize: "0.84rem",
                  lineHeight: 1.55,
                }}
              >
                {item.caption}
              </p>
            </div>
          </Card>
        ))}
      </div>
    </Band>
  );
}

/* -------------------------------------------------------------- timeline */

export function TimelineSection({
  data,
  theme,
}: {
  data: z.infer<typeof timelineSection>;
  theme: PreviewTheme;
}) {
  return (
    <Band theme={theme} tint>
      <SectionHeading theme={theme} heading={data.heading} align="left" />
      <div style={{ display: "grid", gap: "0" }}>
        {data.items.map((item, index) => (
          <div
            key={item.title}
            style={{
              display: "grid",
              gridTemplateColumns: "auto 1fr",
              gap: "1.1rem",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: 999,
                  backgroundColor: theme.primary,
                  marginTop: "0.35rem",
                }}
              />
              {index < data.items.length - 1 ? (
                <span
                  style={{
                    flex: 1,
                    width: 1,
                    backgroundColor: theme.hairline,
                    minHeight: "2rem",
                  }}
                />
              ) : null}
            </div>
            <div style={{ paddingBottom: "1.75rem" }}>
              <p
                style={{
                  color: accentText(theme),
                  fontSize: "0.72rem",
                  fontWeight: 650,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                }}
              >
                {item.marker}
              </p>
              <h3 style={{ marginTop: "0.3rem", fontSize: "0.98rem", fontWeight: 620 }}>
                {item.title}
              </h3>
              <p
                style={{
                  marginTop: "0.3rem",
                  color: theme.muted,
                  fontSize: "0.86rem",
                  lineHeight: 1.6,
                }}
              >
                {item.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </Band>
  );
}

/* ----------------------------------------------------------------- prose */

export function ProseSection({
  data,
  theme,
}: {
  data: z.infer<typeof proseSection>;
  theme: PreviewTheme;
}) {
  return (
    <Band theme={theme}>
      <div style={{ maxWidth: "40rem", marginInline: "auto" }}>
        <h2
          style={{
            fontSize: "clamp(1.4rem, 3vw, 1.9rem)",
            fontWeight: 660,
            letterSpacing: "-0.02em",
          }}
        >
          {data.heading}
        </h2>
        {data.paragraphs.map((paragraph) => (
          <p
            key={paragraph.slice(0, 24)}
            style={{
              marginTop: "1rem",
              color: theme.muted,
              fontSize: "0.95rem",
              lineHeight: 1.7,
            }}
          >
            {paragraph}
          </p>
        ))}
      </div>
    </Band>
  );
}
