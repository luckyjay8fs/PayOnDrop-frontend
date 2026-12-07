import crypto from "node:crypto";
import { sendServerSms, type SmsResult } from "@/lib/sms";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { Order, PaymentMethod } from "@/lib/types";

function hashPin(pin: string): string {
  return crypto.createHash("sha256").update(pin).digest("hex");
}

export interface SettlePaidOrderResult {
  order: Order;
  releasePin: string;
  buyerSms: SmsResult;
  sellerSms: SmsResult | null;
}

/**
 * Transitions a payable order ('requested' | 'link_sent') to 'paid_held',
 * saves payment_method & payment_reference, sends Buyer PIN SMS and Seller
 * escrow notification SMS, and logs 'pin_sent' + 'seller_notified_paid'.
 */
export async function settlePaidOrderAndNotify(params: {
  serviceClient: ReturnType<typeof createServiceRoleClient>;
  order: Order;
  buyerPhone: string;
  paymentMethod: PaymentMethod;
  paymentReference: string;
}): Promise<SettlePaidOrderResult | null> {
  const { serviceClient, order, buyerPhone, paymentMethod, paymentReference } =
    params;

  const releasePin = crypto.randomInt(1000, 10000).toString();
  const pinHash = hashPin(releasePin);

  const { data: updatedOrder, error: updateError } = await serviceClient
    .from("orders")
    .update({
      status: "paid_held",
      buyer_phone: buyerPhone,
      pin_hash: pinHash,
      pin_attempts: 0,
      kopo_kopo_ref: paymentReference,
      payment_method: paymentMethod,
      payment_reference: paymentReference,
    })
    .eq("id", order.id)
    .in("status", ["requested", "link_sent"])
    .select("*")
    .maybeSingle();

  if (updateError || !updatedOrder) {
    return null;
  }

  const finalOrder = updatedOrder as Order;

  const buyerSms = await sendServerSms(
    buyerPhone,
    `PayOnDrop: Funds held safely for ${finalOrder.item_name} (Order #${finalOrder.short_code}). Share Release PIN ${releasePin} ONLY after receiving and inspecting your order.`
  );

  const { data: sellerProfile } = await serviceClient
    .from("profiles")
    .select("mpesa_phone")
    .eq("id", finalOrder.seller_id)
    .maybeSingle();

  const sellerPhone =
    (sellerProfile as { mpesa_phone?: string | null } | null)?.mpesa_phone ??
    null;

  let sellerSms: SmsResult | null = null;
  if (sellerPhone) {
    sellerSms = await sendServerSms(
      sellerPhone,
      `PayOnDrop: Payment secured in escrow for Order #${finalOrder.short_code} (KES ${Number(finalOrder.item_price)}). You may now dispatch your order using your chosen delivery method.`
    );
  }

  await serviceClient.from("order_events").insert([
    {
      order_id: finalOrder.id,
      event_type: "pin_sent",
      metadata: {
        buyer_phone: buyerPhone,
        payment_method: paymentMethod,
        payment_reference: paymentReference,
        sms: buyerSms,
      },
    },
    {
      order_id: finalOrder.id,
      event_type: "seller_notified_paid",
      metadata: {
        seller_phone: sellerPhone,
        payment_method: paymentMethod,
        payment_reference: paymentReference,
        sms: sellerSms,
      },
    },
  ]);

  return {
    order: finalOrder,
    releasePin,
    buyerSms,
    sellerSms,
  };
}
