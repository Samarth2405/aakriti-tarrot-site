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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#140a1a",
};

export const metadata: Metadata = {
  title: "Tarot by Aakriti — Intuitive tarot readings on video call",
  description:
    "Book a live video-call tarot or numerology reading with Aakriti (@tarotby_aakriti). Yes/no guidance from ₹21, love readings, question bundles and numerology.",
  openGraph: {
    title: "Tarot by Aakriti — Intuitive tarot readings on video call",
    description:
      "Guidance, reflection, and energy. Reserve your live video-call tarot or numerology reading slot in IST and confirm with Aakriti on Instagram DM.",
    type: "website",
    locale: "en_IN",
    siteName: "Tarot by Aakriti",
  },
  twitter: {
    card: "summary",
    title: "Tarot by Aakriti — Intuitive tarot readings on video call",
    description:
      "Yes/no guidance from ₹21, love readings, question bundles, and numerology — live on video call.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
