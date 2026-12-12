import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { CompletePhonePrompt } from "@/components/CompletePhonePrompt";
import { DashboardClient } from "@/components/DashboardClient";
import { ensureSellerProfile } from "@/lib/sellers";
import { getSupabaseEnv } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { Order, SellerBusinessSummary, WalletTransaction } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { isConfigured } = getSupabaseEnv();

  if (!isConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black px-4 text-white">
        <div className="w-full max-w-md rounded-2xl border border-[#FFB300]/40 bg-[#090D16] p-6">
          <div className="flex items-center gap-2 text-amber-700">
            <AlertTriangle className="h-5 w-5" />
            <h1 className="text-base font-bold">Supabase Not Configured</h1>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            To protect <code className="font-mono">/dashboard</code> with
            Supabase Auth and persist orders in{" "}
            <code className="font-mono">public.orders</code>:
          </p>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs text-slate-700">
            <li>
              Copy <code className="font-mono">.env.example</code> to{" "}
              <code className="font-mono">.env.local</code> and fill in your
              Supabase URL and Anon Key.
            </li>
            <li>
              Run <code className="font-mono">supabase/schema.sql</code> in your
              Supabase SQL Editor.
            </li>
            <li>Restart the Next.js dev server.</li>
          </ol>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white"
          >
            <ShieldCheck className="h-4 w-4" />
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const savedPhone =
    typeof user.user_metadata?.phone === "string"
      ? user.user_metadata.phone
      : "";

  if (!savedPhone) {
    return (
      <div className="min-h-screen flex flex-col justify-center bg-black px-4 py-8 text-white">
        <div className="mx-auto w-full max-w-md">
          <Link
            href="/"
            className="mb-6 flex items-center justify-center gap-2 text-white"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-xl font-bold tracking-tight">PayOnDrop</span>
          </Link>
          <CompletePhonePrompt />
        </div>
      </div>
    );
  }

  await ensureSellerProfile(supabase, user);

  const buyerFilterExpr = user.email
    ? `buyer_id.eq.${user.id},buyer_email.eq.${user.email}`
    : `buyer_id.eq.${user.id}`;

  const [ordersRes, buyerOrdersRes, profileRes, walletTxRes] = await Promise.all([
    supabase
      .from("orders")
      .select("*")
      .eq("seller_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("orders")
      .select("*")
      .or(buyerFilterExpr)
      .order("created_at", { ascending: false }),
    supabase
      .from("profiles")
      .select(
        "wallet_balance, mpesa_phone, business_name, business_category, business_description, business_gallery"
      )
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("wallet_transactions")
      .select("*")
      .eq("user_id", user.id)
      .in("type", ["escrow_release", "delivery_compensation", "refund", "withdrawal"])
      .order("created_at", { ascending: false })
      .limit(15),
  ]);

  const profileRow = profileRes.data as {
    wallet_balance?: number | string | null;
    mpesa_phone?: string | null;
    business_name?: string | null;
    business_category?: string | null;
    business_description?: string | null;
    business_gallery?: string[] | null;
  } | null;

  const initialBusiness: SellerBusinessSummary = {
    business_name: profileRow?.business_name ?? null,
    business_category: profileRow?.business_category ?? null,
    business_description: profileRow?.business_description ?? null,
    business_gallery: Array.isArray(profileRow?.business_gallery)
      ? profileRow.business_gallery
      : [],
  };

  return (
    <DashboardClient
      userId={user.id}
      userEmail={user.email ?? "Account"}
      initialOrders={(ordersRes.data as Order[]) ?? []}
      initialBuyerOrders={(buyerOrdersRes.data as Order[]) ?? []}
      initialBusiness={initialBusiness}
      initialWalletBalance={Number(profileRow?.wallet_balance ?? 0)}
      defaultMpesaPhone={profileRow?.mpesa_phone ?? savedPhone}
      initialWalletTransactions={(walletTxRes.data as WalletTransaction[]) ?? []}
    />
  );
}
