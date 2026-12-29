import type { Metadata, Viewport } from "next";
// Self-hosted fonts (no external requests, no build-time fetch).
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/cormorant-garamond/700.css";
import "@fontsource/cormorant-garamond/500-italic.css";
import "@fontsource/cormorant-garamond/600-italic.css";
import "@fontsource/jost/400.css";
import "@fontsource/jost/500.css";
import "@fontsource/jost/600.css";
import "./globals.css";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://tarot-by-aakriti-code.vercel.app");

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#140a1a",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Tarot by Aakriti — Intuitive tarot readings on live chat",
  description:
    "Book a one-on-one live chat tarot or numerology reading with Aakriti (@tarotby_aakriti). Yes/no guidance from ₹21, love readings, question bundles and numerology.",
  openGraph: {
    title: "Tarot by Aakriti — Intuitive tarot readings on live chat",
    description:
      "Guidance, reflection, and energy. Reserve your live chat reading slot in IST and message Aakriti directly.",
    type: "website",
    locale: "en_IN",
    siteName: "Tarot by Aakriti",
    images: [
      {
        url: "/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: "Tarot by Aakriti — Intuitive tarot readings on live chat",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Tarot by Aakriti — Intuitive tarot readings on live chat",
    description:
      "Yes/no guidance from ₹21, love readings, question bundles, and numerology — one-on-one live chat.",
    images: ["/twitter-image.png"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
