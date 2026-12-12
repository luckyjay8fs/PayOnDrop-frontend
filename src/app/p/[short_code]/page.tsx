import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { BuyerEscrowClient } from "@/components/BuyerEscrowClient";
import { formatKes, formatOrderNumber } from "@/lib/escrow";
import { getSupabaseEnv } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { Order } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ short_code: string }>;
}): Promise<Metadata> {
  const { short_code } = await params;
  const { isConfigured } = getSupabaseEnv();

  if (!isConfigured) {
    return {
      title: `PayOnDrop Escrow · ${formatOrderNumber(short_code)}`,
    };
  }

  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select(
      "short_code, item_name, item_description, item_price, delivery_fee"
    )
    .eq("short_code", short_code)
    .maybeSingle();

  if (!order) {
    return {
      title: "PayOnDrop — Escrow Order Not Found",
    };
  }

  const typed = order as Pick<
    Order,
    "short_code" | "item_name" | "item_description" | "item_price" | "delivery_fee"
  >;
  const orderNo = formatOrderNumber(typed.short_code);
  const title = `Order ${orderNo} · ${typed.item_name} (${formatKes(
    typed.item_price
  )}) — PayOnDrop Escrow`;
  const descParts = [
    typed.item_description?.trim(),
    `Item: ${formatKes(typed.item_price)}`,
    `Delivery: ${formatKes(typed.delivery_fee)}`,
    "Pay safely on delivery via M-Pesa, Airtel Money, or Card.",
  ].filter(Boolean);
  const description = descParts.join(" · ");

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `/p/${typed.short_code}`,
      siteName: "PayOnDrop",
      type: "website",
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: "PayOnDrop — Secure Pay-on-Delivery Escrow",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/opengraph-image"],
    },
  };
}

export default async function BuyerEscrowPage({
  params,
}: {
  params: Promise<{ short_code: string }>;
}) {
  const { short_code } = await params;
  const { isConfigured } = getSupabaseEnv();

  if (!isConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black px-4 text-white">
        <div className="w-full max-w-md rounded-2xl border border-[#FFB300]/40 bg-[#090D16] p-6">
          <div className="flex items-center gap-2 text-[#FFB300]">
            <AlertTriangle className="h-5 w-5" />
            <h1 className="text-base font-bold">Supabase Not Configured</h1>
          </div>
          <p className="mt-2 text-sm text-slate-300">
            Configure <code className="font-mono">.env.local</code> to load
            escrow link <code className="font-mono">p/{short_code}</code>.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block text-sm font-semibold text-[#00C853] underline"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const [{ data: order }, { data: authData }] = await Promise.all([
    supabase
      .from("orders")
      .select("*")
      .eq("short_code", short_code)
      .maybeSingle(),
    supabase.auth.getUser(),
  ]);

  if (!order) {
    notFound();
  }

  const typedOrder = order as Order;
  const savedPhone =
    typeof authData.user?.user_metadata?.phone === "string"
      ? authData.user.user_metadata.phone
      : "";

  return (
    <BuyerEscrowClient
      initialOrder={typedOrder}
      defaultBuyerPhone={savedPhone}
      defaultBuyerEmail={authData.user?.email ?? ""}
      isSignedIn={Boolean(authData.user)}
    />
  );
}
