import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { Order } from "@/lib/types";

export const dynamic = "force-dynamic";

const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;

async function creditProfileWallet(
  serviceClient: ReturnType<typeof createServiceRoleClient>,
  userId: string,
  amount: number
): Promise<boolean> {
  if (amount <= 0) return true;

  const { data: profile, error: fetchError } = await serviceClient
    .from("profiles")
    .select("wallet_balance")
    .eq("id", userId)
    .maybeSingle();

  if (fetchError || !profile) {
    return false;
  }

  const currentBalance = Number(
    (profile as { wallet_balance: number | string }).wallet_balance ?? 0
  );
  const nextBalance = Math.round((currentBalance + amount) * 100) / 100;

  const { error: updateError } = await serviceClient
    .from("profiles")
    .update({ wallet_balance: nextBalance })
    .eq("id", userId);

  return !updateError;
}

async function creditPlatformLedger(
  serviceClient: ReturnType<typeof createServiceRoleClient>,
  platformFee: number
): Promise<void> {
  if (platformFee <= 0) return;

  const { data: ledger } = await serviceClient
    .from("platform_ledger")
    .select("platform_revenue_balance")
    .eq("id", 1)
    .maybeSingle();

  const currentRevenue = Number(
    (ledger as { platform_revenue_balance?: number | string } | null)
      ?.platform_revenue_balance ?? 0
  );
  const nextRevenue = Math.round((currentRevenue + platformFee) * 100) / 100;

  await serviceClient
    .from("platform_ledger")
    .update({ platform_revenue_balance: nextRevenue })
    .eq("id", 1);
}

function resolvePlatformFee(order: Order): number {
  const itemPrice = Number(order.item_price ?? 0);
  if (itemPrice <= 499) return 0;
  const storedFee = Number(order.platform_fee ?? 0);
  return storedFee > 0 ? storedFee : Math.round(itemPrice * 0.008 * 100) / 100;
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization") ?? "";
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 500 }
    );
  }

  const serviceClient = createServiceRoleClient();
  const now = new Date();
  const nowIso = now.toISOString();
  const releaseCutoffIso = new Date(
    now.getTime() - FORTY_EIGHT_HOURS_MS
  ).toISOString();

  let releasedCount = 0;
  let refundedCount = 0;

  // Case A: 48-Hour Auto-Release to Seller
  const { data: staleDispatched, error: dispatchedQueryError } =
    await serviceClient
      .from("orders")
      .select("*")
      .eq("status", "dispatched")
      .lt("dispatched_at", releaseCutoffIso);

  if (dispatchedQueryError) {
    return NextResponse.json(
      { error: dispatchedQueryError.message },
      { status: 500 }
    );
  }

  for (const order of (staleDispatched as Order[] | null) ?? []) {
    const { data: claimedOrder, error: claimError } = await serviceClient
      .from("orders")
      .update({
        status: "completed",
        completed_at: nowIso,
        pin_hash: null,
      })
      .eq("id", order.id)
      .eq("status", "dispatched")
      .select("*")
      .maybeSingle();

    if (claimError || !claimedOrder) {
      continue;
    }

    const sellerCredit = Math.max(
      0,
      Math.round(
        (Number(order.item_price) + Number(order.delivery_fee)) * 100
      ) / 100
    );
    const platformFee = resolvePlatformFee(order);

    await creditProfileWallet(serviceClient, order.seller_id, sellerCredit);

    const txInserts: Array<{
      user_id: string | null;
      order_id: string;
      type: "escrow_release" | "platform_fee";
      amount: number;
      status: "completed";
    }> = [
      {
        user_id: order.seller_id,
        order_id: order.id,
        type: "escrow_release",
        amount: sellerCredit,
        status: "completed",
      },
    ];

    if (platformFee > 0) {
      await creditPlatformLedger(serviceClient, platformFee);
      txInserts.push({
        user_id: null,
        order_id: order.id,
        type: "platform_fee",
        amount: platformFee,
        status: "completed",
      });
    }

    await serviceClient.from("wallet_transactions").insert(txInserts);

    await serviceClient.from("order_events").insert({
      order_id: order.id,
      event_type: "auto_released_48h",
      metadata: {
        short_code: order.short_code,
        seller_credit: sellerCredit,
        platform_fee: platformFee,
      },
    });

    releasedCount += 1;
  }

  // Case B: 12-Hour Auto-Refund to Buyer
  const { data: expiredGraceOrders, error: graceQueryError } =
    await serviceClient
      .from("orders")
      .select("*")
      .eq("status", "not_received")
      .lt("grace_expires_at", nowIso);

  if (graceQueryError) {
    return NextResponse.json(
      { error: graceQueryError.message },
      { status: 500 }
    );
  }

  for (const order of (expiredGraceOrders as Order[] | null) ?? []) {
    const { data: claimedOrder, error: claimError } = await serviceClient
      .from("orders")
      .update({
        status: "refunded",
        pin_hash: null,
      })
      .eq("id", order.id)
      .eq("status", "not_received")
      .select("*")
      .maybeSingle();

    if (claimError || !claimedOrder) {
      continue;
    }

    const refundAmount = Math.max(
      0,
      Math.round(
        (Number(order.item_price) + Number(order.delivery_fee)) * 100
      ) / 100
    );
    const platformFee = resolvePlatformFee(order);

    let matchedBuyerId: string | null = order.buyer_id ?? null;
    if (!matchedBuyerId && order.buyer_phone) {
      const { data: buyerProfile } = await serviceClient
        .from("profiles")
        .select("id")
        .eq("mpesa_phone", order.buyer_phone)
        .maybeSingle();
      matchedBuyerId =
        (buyerProfile as { id?: string } | null)?.id ?? null;
    }

    const creditedBuyer = matchedBuyerId
      ? await creditProfileWallet(serviceClient, matchedBuyerId, refundAmount)
      : false;

    const refundTxInserts: Array<{
      user_id: string | null;
      order_id: string;
      type: "refund" | "platform_fee";
      amount: number;
      status: "completed" | "pending";
    }> = [
      {
        user_id: creditedBuyer ? matchedBuyerId : null,
        order_id: order.id,
        type: "refund",
        amount: refundAmount,
        status: creditedBuyer ? "completed" : "pending",
      },
    ];

    if (platformFee > 0) {
      await creditPlatformLedger(serviceClient, platformFee);
      refundTxInserts.push({
        user_id: null,
        order_id: order.id,
        type: "platform_fee",
        amount: platformFee,
        status: "completed",
      });
    }

    await serviceClient.from("wallet_transactions").insert(refundTxInserts);

    await serviceClient.from("order_events").insert({
      order_id: order.id,
      event_type: "auto_refunded_12h",
      metadata: {
        short_code: order.short_code,
        buyer_id: creditedBuyer ? matchedBuyerId : null,
        buyer_phone: order.buyer_phone,
        refund_amount: refundAmount,
        platform_fee: platformFee,
      },
    });

    refundedCount += 1;
  }

  return NextResponse.json({
    released_count: releasedCount,
    refunded_count: refundedCount,
  });
}
