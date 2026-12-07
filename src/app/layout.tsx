import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PayOnDrop — Pay-on-Delivery Escrow for Social Sellers & Businesses",
  description:
    "Create instant M-Pesa escrow links for orders from any social platform — Instagram, WhatsApp, TikTok, Facebook, X and more. Funds are held safely until delivery is confirmed.",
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
