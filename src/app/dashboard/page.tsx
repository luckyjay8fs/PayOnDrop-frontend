import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { CompletePhonePrompt } from "@/components/CompletePhonePrompt";
import { DashboardClient } from "@/components/DashboardClient";
import { ensureSellerProfile } from "@/lib/sellers";
import { getSupabaseEnv } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { Order, WalletTransaction } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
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
      <div className="min-h-dvh flex flex-col justify-center bg-slate-50 px-4 py-8">
        <div className="mx-auto w-full max-w-md">
          <Link
            href="/"
            className="mb-6 flex items-center justify-center gap-2 text-slate-900"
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

  const [ordersRes, profileRes, walletTxRes] = await Promise.all([
    supabase
      .from("orders")
      .select("*")
      .eq("seller_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("wallet_balance, mpesa_phone")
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
  } | null;

  return (
    <DashboardClient
      userId={user.id}
      userEmail={user.email ?? "Seller"}
      initialOrders={(ordersRes.data as Order[]) ?? []}
      initialWalletBalance={Number(profileRow?.wallet_balance ?? 0)}
      defaultMpesaPhone={profileRow?.mpesa_phone ?? savedPhone}
      initialWalletTransactions={(walletTxRes.data as WalletTransaction[]) ?? []}
    />
  );
}
