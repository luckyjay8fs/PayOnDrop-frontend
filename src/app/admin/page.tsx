import { notFound, redirect } from "next/navigation";
import { AdminClient } from "@/components/AdminClient";
import { getSupabaseEnv } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { Order, OrderEvent, WalletTransaction } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const { isConfigured } = getSupabaseEnv();
  if (!isConfigured) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin");
  }

  const adminUserId = process.env.ADMIN_USER_ID?.trim();
  if (!adminUserId || user.id !== adminUserId) {
    notFound();
  }

  const [ordersRes, eventsRes, walletTxRes, ledgerRes] = await Promise.all([
    supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("order_events")
      .select("*")
      .order("created_at", { ascending: true }),
    supabase
      .from("wallet_transactions")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("platform_ledger")
      .select("platform_revenue_balance")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  const platformBalance = Number(
    (ledgerRes.data as { platform_revenue_balance?: number } | null)
      ?.platform_revenue_balance ?? 0
  );

  return (
    <AdminClient
      initialOrders={(ordersRes.data as Order[]) ?? []}
      initialEvents={(eventsRes.data as OrderEvent[]) ?? []}
      initialWalletTransactions={
        (walletTxRes.data as WalletTransaction[]) ?? []
      }
      platformRevenueBalance={platformBalance}
      adminEmail={user.email ?? user.id}
    />
  );
}
