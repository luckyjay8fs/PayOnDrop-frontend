import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { AuthCard } from "@/components/AuthCard";
import { BuyerEscrowClient } from "@/components/BuyerEscrowClient";
import { CompletePhonePrompt } from "@/components/CompletePhonePrompt";
import { formatKes } from "@/lib/escrow";
import { getSupabaseEnv } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { Order } from "@/lib/types";

export const dynamic = "force-dynamic";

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

  if (!authData.user) {
    return (
      <div className="min-h-dvh bg-slate-50 px-4 py-8">
        <div className="mx-auto w-full max-w-md space-y-4">
          <Link
            href="/"
            className="flex items-center justify-center gap-2 text-slate-900"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-xl font-bold tracking-tight">PayOnDrop</span>
          </Link>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                  Escrow Order p/{typedOrder.short_code}
                </p>
                <p className="truncate text-sm font-bold text-slate-900">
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
          </div>

          <AuthCard
            portalLabel="Buyer Checkout"
            signInTitle="Sign in to pay safely"
            signUpTitle="Create buyer account"
            subtitle="Sign in with Google, Facebook, or email to lock M-Pesa funds in PayOnDrop escrow."
            signInButtonLabel="Sign In to Continue"
            signUpButtonLabel="Create Account & Continue"
            nextPath={`/p/${short_code}`}
            emailPlaceholder="buyer@example.co.ke"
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
          <Link
            href="/"
            className="flex items-center justify-center gap-2 text-slate-900"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-xl font-bold tracking-tight">PayOnDrop</span>
          </Link>
          <CompletePhonePrompt
            subtitle="Add your M-Pesa phone number to receive your 4-digit Release PIN via SMS and complete checkout."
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
