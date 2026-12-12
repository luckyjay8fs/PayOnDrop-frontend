import type { Metadata, Viewport } from "next";
import "./globals.css";

const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://payondrop.com";
const googleSiteVerification =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  alternates: {
    canonical: "/",
  },
  title: "PayOnDrop — Pay-on-Delivery Escrow for Social Sellers & Businesses",
  description:
    "Create instant escrow links for orders from any social platform — Instagram, WhatsApp, TikTok, Facebook, X and more. Funds are held safely until delivery is confirmed.",
  keywords: [
    "PayOnDrop",
    "pay on delivery escrow",
    "social commerce escrow",
    "M-Pesa escrow",
    "safe online shopping Kenya",
    "payment link escrow",
  ],
  verification: googleSiteVerification
    ? { google: googleSiteVerification }
    : undefined,
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
  openGraph: {
    title: "PayOnDrop — Secure Pay-on-Delivery Escrow",
    description:
      "Protected pay-on-delivery escrow links for social commerce. Inspect your order first before sharing your 5-digit Release PIN.",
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
  themeColor: "#000000",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-dvh bg-black text-white antialiased selection:bg-[#00C853]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
