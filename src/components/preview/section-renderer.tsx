"use client";

import type { Section } from "@/lib/ai/sections";
import type { PreviewTheme } from "@/components/preview/theme";
import {
  CtaSection,
  FeatureGridSection,
  FeatureSplitSection,
  GallerySection,
  HeroSection,
  LogoWallSection,
  PricingSection,
  ProseSection,
  StatsSection,
  StepsSection,
  TestimonialsSection,
  TimelineSection,
} from "@/components/preview/sections/static-sections";
import {
  ChatSection,
  ComparisonSection,
  DashboardSection,
  FaqSection,
  FormSection,
  TabsSection,
} from "@/components/preview/sections/interactive-sections";

/**
 * Maps a section onto its renderer.
 *
 * The `never` in the default branch is load-bearing: adding a variant to the
 * schema without adding a renderer here is a type error, so the vocabulary and
 * the UI can't drift apart.
 */
export function SectionRenderer({
  section,
  theme,
  projectId,
  route,
  navigate,
}: {
  section: Section;
  theme: PreviewTheme;
  projectId: string;
  route: string;
  navigate: (route: string) => void;
}) {
  switch (section.type) {
    case "hero":
      return <HeroSection data={section} theme={theme} navigate={navigate} />;
    case "featureGrid":
      return <FeatureGridSection data={section} theme={theme} />;
    case "featureSplit":
      return <FeatureSplitSection data={section} theme={theme} />;
    case "steps":
      return <StepsSection data={section} theme={theme} />;
    case "stats":
      return <StatsSection data={section} theme={theme} />;
    case "testimonials":
      return <TestimonialsSection data={section} theme={theme} />;
    case "logoWall":
      return <LogoWallSection data={section} theme={theme} />;
    case "faq":
      return <FaqSection data={section} theme={theme} />;
    case "pricing":
      return <PricingSection data={section} theme={theme} />;
    case "cta":
      return <CtaSection data={section} theme={theme} navigate={navigate} />;
    case "comparison":
      return <ComparisonSection data={section} theme={theme} />;
    case "chat":
      return (
        <ChatSection
          data={section}
          theme={theme}
          projectId={projectId}
          route={route}
        />
      );
    case "dashboard":
      return <DashboardSection data={section} theme={theme} />;
    case "form":
      return <FormSection data={section} theme={theme} />;
    case "gallery":
      return <GallerySection data={section} theme={theme} />;
    case "timeline":
      return <TimelineSection data={section} theme={theme} />;
    case "tabs":
      return <TabsSection data={section} theme={theme} />;
    case "prose":
      return <ProseSection data={section} theme={theme} />;
    default: {
      const exhaustive: never = section;
      void exhaustive;
      return null;
    }
  }
}
