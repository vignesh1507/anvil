import type { UiDirection } from "@/lib/ai/schemas";

/**
 * Turns the four colours and two scales the model picked into the full set of
 * values a page actually needs.
 *
 * The model is only asked for decisions a designer would make; everything
 * derivable — hairlines, muted text, the colour that sits legibly on top of a
 * button — is computed, so a generated concept can't ship white text on a
 * yellow button.
 */

export type PreviewTheme = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  muted: string;
  subtle: string;
  hairline: string;
  primary: string;
  accent: string;
  onPrimary: string;
  radius: { card: string; control: string; pill: string };
  space: { section: string; gap: string };
  isDark: boolean;
};

function toRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

/** WCAG relative luminance. */
function luminance(hex: string): number {
  const channels = toRgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = toRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Picks black or white for text sitting on `background`, whichever reads. */
function readableOn(background: string): string {
  return contrast(background, "#ffffff") >= contrast(background, "#0a0a0a")
    ? "#ffffff"
    : "#0a0a0a";
}

const RADIUS = {
  sharp: { card: "4px", control: "4px", pill: "4px" },
  soft: { card: "14px", control: "10px", pill: "999px" },
  round: { card: "24px", control: "16px", pill: "999px" },
} as const;

const DENSITY = {
  airy: { section: "clamp(3.5rem, 8vw, 6rem)", gap: "1.25rem" },
  balanced: { section: "clamp(2.75rem, 6vw, 4.5rem)", gap: "1rem" },
  dense: { section: "clamp(2rem, 4vw, 3rem)", gap: "0.75rem" },
} as const;

export function buildTheme(ui: UiDirection): PreviewTheme {
  const isDark = ui.theme === "dark";
  const text = ui.textColor;

  // A surface identical to the page reads as no surface at all.
  const surface =
    contrast(ui.surfaceColor, ui.backgroundColor) < 1.04
      ? rgba(text, isDark ? 0.05 : 0.035)
      : ui.surfaceColor;

  return {
    bg: ui.backgroundColor,
    surface,
    surfaceAlt: rgba(text, isDark ? 0.08 : 0.05),
    text,
    muted: rgba(text, 0.68),
    subtle: rgba(text, 0.48),
    hairline: rgba(text, isDark ? 0.14 : 0.11),
    primary: ui.primaryColor,
    accent: ui.accentColor,
    onPrimary: readableOn(ui.primaryColor),
    radius: RADIUS[ui.radius],
    space: DENSITY[ui.density],
    isDark,
  };
}

/** Accent text that stays readable when the model picks a pale accent. */
export function accentText(theme: PreviewTheme): string {
  return contrast(theme.accent, theme.bg) >= 3 ? theme.accent : theme.primary;
}
