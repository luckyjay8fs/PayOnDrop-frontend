import { redirect } from "next/navigation";
import { AdminClient } from "@/components/AdminClient";
import { getSupabaseEnv } from "@/lib/supabase/config";
import { createClient, createServiceRoleClient } from "@/lib/supabase/server";
import type {
  Order,
  OrderEvent,
  SellerBusinessSummary,
  WalletTransaction,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const { isConfigured } = getSupabaseEnv();
  if (!isConfigured) {
    redirect("/dashboard");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin");
  }

  // Server-side role check in public.profiles using service role
  const serviceClient = createServiceRoleClient();
  const { data: profile } = await serviceClient
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const role = (profile as { role?: string } | null)?.role;
  if (role !== "admin") {
    redirect("/dashboard");
  }

  const [ordersRes, eventsRes, walletTxRes, payoutTxRes, ledgerRes, profilesRes] =
    await Promise.all([
      serviceClient
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false }),
      serviceClient
        .from("order_events")
        .select("*")
        .order("created_at", { ascending: true }),
      serviceClient
        .from("wallet_transactions")
        .select("*, orders(short_code)")
        .in("type", ["platform_fee", "admin_sweep"])
        .order("created_at", { ascending: false })
        .limit(50),
      serviceClient
        .from("wallet_transactions")
        .select("*, orders(short_code)")
        .in("type", ["withdrawal", "refund_to_original_method", "refund"])
        .order("created_at", { ascending: false })
        .limit(50),
      serviceClient
        .from("platform_ledger")
        .select("platform_revenue_balance")
        .eq("id", 1)
        .maybeSingle(),
      serviceClient
        .from("profiles")
        .select("id, wallet_balance, business_name, business_category"),
    ]);

  const orders = (ordersRes.data as Order[]) ?? [];
  const platformBalance = Number(
    (ledgerRes.data as { platform_revenue_balance?: number } | null)
      ?.platform_revenue_balance ?? 0
  );
  const lockedEscrowKes = orders
    .filter(
      (o) =>
        o.status === "paid_held" ||
        o.status === "dispatched" ||
        o.status === "not_received" ||
        o.status === "replacement_pending"
    )
    .reduce(
      (sum, o) => sum + Number(o.item_price) + Number(o.delivery_fee),
      0
    );
  const profileRows =
    (profilesRes.data as Array<{
      id: string;
      wallet_balance: number;
      business_name?: string | null;
      business_category?: string | null;
    }> | null) ?? [];
  const totalUserWalletBalance = profileRows.reduce(
    (sum, p) => sum + Number(p.wallet_balance || 0),
    0
  );
  const sellerBusinessMap: Record<string, SellerBusinessSummary> = {};
  for (const p of profileRows) {
    if (p.business_name || p.business_category) {
      sellerBusinessMap[p.id] = {
        business_name: p.business_name ?? null,
        business_category: p.business_category ?? null,
      };
    }
  }

  return (
    <AdminClient
      initialOrders={orders}
      initialEvents={(eventsRes.data as OrderEvent[]) ?? []}
      initialFeeLedger={(walletTxRes.data as WalletTransaction[]) ?? []}
      initialPayoutLedger={(payoutTxRes.data as WalletTransaction[]) ?? []}
      sellerBusinessMap={sellerBusinessMap}
      platformRevenueBalance={platformBalance}
      lockedEscrowKes={lockedEscrowKes}
      totalUserWalletBalance={totalUserWalletBalance}
      hasServiceRoleKey={Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim())}
      adminEmail={user.email ?? user.id}
    />
  );
}
