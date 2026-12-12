import type { Metadata, Viewport } from "next";
import "./globals.css";

const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://payondrop.com";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: "PayOnDrop — Pay-on-Delivery Escrow for Social Sellers & Businesses",
  description:
    "Create instant escrow links for orders from any social platform — Instagram, WhatsApp, TikTok, Facebook, X and more. Funds are held safely until delivery is confirmed.",
  openGraph: {
    title: "PayOnDrop — Secure Pay-on-Delivery Escrow",
    description:
      "Protected pay-on-delivery escrow links for social commerce. Inspect your order first before sharing your 4-digit Release PIN.",
    siteName: "PayOnDrop",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "PayOnDrop — Secure Pay-on-Delivery Escrow",
    description:
      "Protected pay-on-delivery escrow links for social commerce.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#059669",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
