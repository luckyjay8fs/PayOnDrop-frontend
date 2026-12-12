import { NextResponse } from "next/server";
import { clampDeliveryWindowHours, formatOrderNumber } from "@/lib/escrow";
import { resolveRegisteredUserEmail, sendServerEmail } from "@/lib/email";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { Order } from "@/lib/types";

export const dynamic = "force-dynamic";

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

  let releasedCount = 0;
  let refundedCount = 0;

  // Case A: Dynamic Delivery Window Auto-Release to Seller (batch of 100 rows)
  const { data: dispatchedOrders, error: dispatchedQueryError } =
    await serviceClient
      .from("orders")
      .select("*")
      .eq("status", "dispatched")
      .not("dispatched_at", "is", null)
      .or(`delivery_deadline_at.lte.${nowIso},delivery_deadline_at.is.null`)
      .limit(100);

  if (dispatchedQueryError) {
    return NextResponse.json(
      { error: dispatchedQueryError.message },
      { status: 500 }
    );
  }

  const staleDispatched = ((dispatchedOrders as Order[] | null) ?? []).filter(
    (order) => {
      if (order.delivery_deadline_at) {
        return new Date(order.delivery_deadline_at).getTime() < now.getTime();
      }
      const dispatchedMs = new Date(
        order.dispatched_at ?? order.updated_at
      ).getTime();
      const windowHours = clampDeliveryWindowHours(order.delivery_window_hours);
      return dispatchedMs + windowHours * 60 * 60 * 1000 < now.getTime();
    }
  );

  for (const order of staleDispatched) {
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
      idempotency_key: string;
    }> = [
      {
        user_id: order.seller_id,
        order_id: order.id,
        type: "escrow_release",
        amount: sellerCredit,
        status: "completed",
        idempotency_key: `escrow_release:${order.id}`,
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
        idempotency_key: `platform_fee:${order.id}`,
      });
    }

    await serviceClient
      .from("wallet_transactions")
      .upsert(txInserts, { onConflict: "idempotency_key", ignoreDuplicates: true });

    await serviceClient.from("order_events").insert({
      order_id: order.id,
      event_type: "auto_released_48h",
      metadata: {
        short_code: order.short_code,
        seller_credit: sellerCredit,
        platform_fee: platformFee,
      },
    });

    const sellerEmail = await resolveRegisteredUserEmail(
      serviceClient,
      order.seller_id
    );
    if (sellerEmail) {
      const orderNo = formatOrderNumber(order.short_code);
      await sendServerEmail({
        to: sellerEmail,
        subject: `Escrow Released — Order ${orderNo}`,
        text: `PayOnDrop: The delivery window has elapsed for Order ${orderNo} (${order.item_name}). KES ${sellerCredit} has been credited to your PayOnDrop wallet.`,
      });
    }

    releasedCount += 1;
  }

  // Case B: Expired Grace Period Auto-Refund to Buyer (batch of 100 rows)
  const { data: expiredGraceOrders, error: graceQueryError } =
    await serviceClient
      .from("orders")
      .select("*")
      .eq("status", "not_received")
      .lt("grace_expires_at", nowIso)
      .limit(100);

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
    const paymentMethod =
      order.payment_method === "card"
        ? "card"
        : order.payment_method === "airtel_money"
          ? "airtel_money"
          : "mpesa";
    const paymentReference =
      order.payment_reference ?? order.kopo_kopo_ref ?? null;
    const payoutChannel =
      paymentMethod === "card"
        ? "card_bank"
        : paymentMethod === "airtel_money"
          ? "airtel_money"
          : "mpesa";
    const payoutDestination = paymentReference ?? order.buyer_phone ?? null;

    const useMock =
      (process.env.USE_MOCK_GATEWAY ?? "true").trim().toLowerCase() === "true" ||
      !process.env.KOPOKOPO_CLIENT_ID?.trim() ||
      !process.env.KOPOKOPO_CLIENT_SECRET?.trim();

    let refundGatewayRef: string | null = null;
    const refundCurrency = order.payment_currency ?? "KES";
    const refundFxRate = Number(order.fx_rate ?? 1) || 1;
    const refundPaymentAmount =
      refundCurrency === "KES"
        ? refundAmount
        : Number((refundAmount * refundFxRate).toFixed(2));

    if (refundAmount > 0) {
      if (useMock) {
        refundGatewayRef = `K2REFUNDMOCK-${order.short_code.toUpperCase()}`;
        console.log(
          `[MOCK REFUND] Refunded ${refundCurrency} ${refundPaymentAmount} (KES ${refundAmount}) to original ${paymentMethod}`
        );
      } else {
        const kopoBaseUrl =
          process.env.KOPOKOPO_BASE_URL?.trim() || "https://sandbox.kopokopo.com";
        const tokenRes = await fetch(`${kopoBaseUrl}/oauth/token`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: process.env.KOPOKOPO_CLIENT_ID!.trim(),
            client_secret: process.env.KOPOKOPO_CLIENT_SECRET!.trim(),
            grant_type: "client_credentials",
          }).toString(),
        });
        const tokenData = (await tokenRes.json()) as { access_token?: string };
        if (
          tokenRes.ok &&
          tokenData.access_token &&
          (paymentMethod === "mpesa" || paymentMethod === "airtel_money") &&
          order.buyer_phone
        ) {
          const payRes = await fetch(`${kopoBaseUrl}/api/v1/payments`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${tokenData.access_token}`,
            },
            body: JSON.stringify({
              destination_type: "mobile_wallet",
              destination_reference: `+${order.buyer_phone}`,
              amount: { currency: "KES", value: refundAmount },
              metadata: {
                order_id: order.id,
                short_code: order.short_code,
                order_number: formatOrderNumber(order.short_code),
                payment_reference: paymentReference,
              },
            }),
          });
          refundGatewayRef =
            payRes.headers.get("location")?.split("/").pop() ?? paymentReference;
        } else {
          refundGatewayRef = paymentReference;
        }
      }
    }

    const refundTxInserts: Array<{
      user_id: string | null;
      order_id: string;
      type: "refund_to_original_method" | "platform_fee";
      amount: number;
      status: "completed";
      payout_channel?: "mpesa" | "airtel_money" | "card_bank" | null;
      payout_destination?: string | null;
      idempotency_key: string;
    }> = [
      {
        user_id: order.buyer_id ?? null,
        order_id: order.id,
        type: "refund_to_original_method",
        amount: refundAmount,
        status: "completed",
        payout_channel: payoutChannel,
        payout_destination: payoutDestination,
        idempotency_key: `refund_to_original_method:${order.id}`,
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
        idempotency_key: `platform_fee:${order.id}`,
      });
    }

    await serviceClient
      .from("wallet_transactions")
      .upsert(refundTxInserts, { onConflict: "idempotency_key", ignoreDuplicates: true });

    await serviceClient.from("order_events").insert([
      {
        order_id: order.id,
        event_type: "auto_refunded_12h",
        metadata: {
          short_code: order.short_code,
          payment_method: paymentMethod,
          payment_reference: paymentReference,
          buyer_phone: order.buyer_phone,
          refund_amount: refundAmount,
          platform_fee: platformFee,
        },
      },
      {
        order_id: order.id,
        event_type: "refund_to_original_method",
        metadata: {
          short_code: order.short_code,
          payment_method: paymentMethod,
          payment_reference: paymentReference,
          buyer_phone: order.buyer_phone,
          refund_amount: refundAmount,
          refund_currency: refundCurrency,
          refund_payment_amount: refundPaymentAmount,
          fx_rate: refundFxRate,
          refund_gateway_ref: refundGatewayRef,
        },
      },
    ]);

    const orderNo = formatOrderNumber(order.short_code);
    const [sellerEmail, buyerEmail] = await Promise.all([
      resolveRegisteredUserEmail(serviceClient, order.seller_id),
      resolveRegisteredUserEmail(serviceClient, order.buyer_id),
    ]);

    if (buyerEmail) {
      await sendServerEmail({
        to: buyerEmail,
        subject: `Escrow Auto-Refunded — Order ${orderNo}`,
        text: `PayOnDrop: The 12-hour grace period expired for Order ${orderNo} (${order.item_name}). KES ${refundAmount} (Item Price + Delivery Fee) has been refunded automatically to your original ${paymentMethod} payment method.`,
      });
    }

    if (sellerEmail) {
      await sendServerEmail({
        to: sellerEmail,
        subject: `Order Auto-Refunded After 12h Grace — Order ${orderNo}`,
        text: `PayOnDrop: Order ${orderNo} (${order.item_name}) was not confirmed within the 12-hour grace period, so KES ${refundAmount} was refunded automatically to the buyer.`,
      });
    }

    refundedCount += 1;
  }

  return NextResponse.json({
    released_count: releasedCount,
    refunded_count: refundedCount,
  });
}
