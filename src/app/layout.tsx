import type { Metadata, Viewport } from "next";
import { Instrument_Sans, JetBrains_Mono } from "next/font/google";

import "./globals.css";

const sans = Instrument_Sans({
  variable: "--font-sans-stack",
  subsets: ["latin"],
  display: "swap",
});

const mono = JetBrains_Mono({
  variable: "--font-mono-stack",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: {
    default: "Anvil — Turn any website into a product blueprint",
    template: "%s · Anvil",
  },
  description:
    "Point Anvil at a website, describe what you want to build, and get a full teardown plus a buildable product concept you can shape by chatting with it.",
  openGraph: {
    title: "Anvil — Turn any website into a product blueprint",
    description:
      "Analyze any product's website and generate a buildable concept: features, navigation, page structure, UI direction and pricing.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#07080b",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${mono.variable} antialiased`}
    >
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
