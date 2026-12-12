import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { AuthCard } from "@/components/AuthCard";
import { BuyerEscrowClient } from "@/components/BuyerEscrowClient";
import { CompletePhonePrompt } from "@/components/CompletePhonePrompt";
import { PayOnDropWordmark } from "@/components/PayOnDropLogo";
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
      <div className="min-h-dvh flex items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-amber-700">
            <AlertTriangle className="h-5 w-5" />
            <h1 className="text-base font-bold">Supabase Not Configured</h1>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Configure <code className="font-mono">.env.local</code> to load
            escrow link <code className="font-mono">p/{short_code}</code>.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block text-sm font-semibold text-emerald-700 underline"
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
  const orderNo = formatOrderNumber(typedOrder.short_code);
  const previewImages = Array.from(
    new Set([
      ...(typedOrder.item_images ?? []),
      ...((typedOrder.order_items ?? []).flatMap((item) => item.images ?? [])),
    ])
  );

  if (!authData.user) {
    return (
      <div className="min-h-dvh bg-slate-50 px-4 py-8">
        <div className="mx-auto w-full max-w-md space-y-4">
          <Link href="/" className="flex items-center justify-center">
            <PayOnDropWordmark size="lg" subtitle />
          </Link>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                  Escrow Order{" "}
                  <span className="font-mono">{orderNo}</span>
                </p>
                <p className="text-base font-bold text-slate-900">
                  {typedOrder.item_name}
                </p>
              </div>
              <span className="shrink-0 rounded-lg bg-emerald-50 px-2.5 py-1 text-sm font-extrabold text-emerald-800">
                {formatKes(
                  Number(typedOrder.item_price) +
                    Number(typedOrder.delivery_fee) +
                    Number(typedOrder.gateway_fee) +
                    Number(typedOrder.platform_fee)
                )}
              </span>
            </div>

            {typedOrder.item_description && (
              <p className="text-xs leading-relaxed text-slate-600">
                {typedOrder.item_description}
              </p>
            )}

            <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
              <span>
                Item:{" "}
                <strong className="text-slate-800">
                  {formatKes(typedOrder.item_price)}
                </strong>
              </span>
              <span>
                Delivery:{" "}
                <strong className="text-slate-800">
                  {formatKes(typedOrder.delivery_fee)}
                </strong>
              </span>
              <span>
                Protection:{" "}
                <strong className="text-slate-800">
                  {formatKes(typedOrder.platform_fee)}
                </strong>
              </span>
            </div>

            {typedOrder.order_items && typedOrder.order_items.length > 0 && (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                {typedOrder.order_items.map((item, idx) => (
                  <li
                    key={`${item.name}-${idx}`}
                    className="flex items-center justify-between gap-2 py-1.5"
                  >
                    <span className="font-medium text-slate-800">
                      {item.name}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatKes(item.price)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {previewImages.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pt-1">
                {previewImages.map((url, idx) => (
                  <a
                    key={`${url}-${idx}`}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={typedOrder.item_name}
                      className="h-full w-full object-cover"
                    />
                  </a>
                ))}
              </div>
            )}
          </div>

          <AuthCard
            portalLabel="Buyer Checkout"
            signInTitle="Sign in to pay safely"
            signUpTitle="Create buyer account"
            subtitle="Sign in with Google, Facebook, or email to pay via M-Pesa, Airtel Money, or Card."
            signInButtonLabel="Sign In to Continue"
            signUpButtonLabel="Create Account & Continue"
            nextPath={`/p/${short_code}`}
            emailPlaceholder="buyer@payondrop.com"
          />
        </div>
      </div>
    );
  }

  const savedPhone =
    typeof authData.user.user_metadata?.phone === "string"
      ? authData.user.user_metadata.phone
      : "";

  if (!savedPhone) {
    return (
      <div className="min-h-dvh bg-slate-50 px-4 py-8">
        <div className="mx-auto w-full max-w-md space-y-4">
          <Link href="/" className="flex items-center justify-center">
            <PayOnDropWordmark size="lg" subtitle />
          </Link>
          <CompletePhonePrompt
            subtitle="Add your phone number to receive your 4-digit Release PIN via SMS and complete checkout."
            buttonLabel="Save Phone & Continue to Checkout"
          />
        </div>
      </div>
    );
  }

  return (
    <BuyerEscrowClient
      initialOrder={typedOrder}
      defaultBuyerPhone={savedPhone}
    />
  );
}
