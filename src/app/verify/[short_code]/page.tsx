import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import {
  RiderVerifyClient,
  type PublicRiderOrder,
} from "@/components/RiderVerifyClient";
import { getSupabaseEnv } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function RiderVerifyPage({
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
            rider verification for{" "}
            <code className="font-mono">p/{short_code}</code>.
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
  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, short_code, item_name, status, item_price, delivery_fee, platform_fee, pin_attempts"
    )
    .eq("short_code", short_code)
    .maybeSingle();

  if (!order) {
    notFound();
  }

  return <RiderVerifyClient initialOrder={order as PublicRiderOrder} />;
}
