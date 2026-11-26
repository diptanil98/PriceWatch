import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/layout/Providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "PriceWatch — AI price tracker for India", template: "%s · PriceWatch" },
  description:
    "Track prices across Amazon, Flipkart, Croma and Reliance Digital. Get instant Telegram alerts and AI deal verdicts.",
};

export const viewport: Viewport = { themeColor: "#0b0d14" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <a
          href="#main"
          className="bg-primary text-primary-fg sr-only z-[200] rounded-md px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
