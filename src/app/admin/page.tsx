import { notFound, redirect } from "next/navigation";
import { AdminClient } from "@/components/AdminClient";
import { getSupabaseEnv } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { Order, OrderEvent, PayoutLog } from "@/lib/types";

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

  const [ordersRes, eventsRes, payoutsRes] = await Promise.all([
    supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("order_events")
      .select("*")
      .order("created_at", { ascending: true }),
    supabase
      .from("payout_logs")
      .select("*")
      .order("created_at", { ascending: false }),
  ]);

  return (
    <AdminClient
      initialOrders={(ordersRes.data as Order[]) ?? []}
      initialEvents={(eventsRes.data as OrderEvent[]) ?? []}
      initialPayoutLogs={(payoutsRes.data as PayoutLog[]) ?? []}
      adminEmail={user.email ?? user.id}
    />
  );
}
