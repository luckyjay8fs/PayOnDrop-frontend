import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { normalizeKenyanPhone } from "@/lib/escrow";
import { settlePaidOrderAndNotify } from "@/lib/payment-settlement";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { Order, PaymentMethod } from "@/lib/types";

export const dynamic = "force-dynamic";

interface KopoKopoWebhookPayload {
  topic?: string;
  id?: string;
  event?: {
    type?: string;
    resource?: {
      id?: string;
      reference?: string;
      status?: string;
      sender_phone_number?: string;
      metadata?: {
        short_code?: string;
        order_id?: string;
        payment_method?: string;
      };
    };
  };
  data?: {
    id?: string;
    attributes?: {
      status?: string;
      metadata?: {
        short_code?: string;
        order_id?: string;
        payment_method?: string;
      };
      event?: {
        resource?: {
          reference?: string;
          sender_phone_number?: string;
        };
      };
    };
  };
}

function verifyKopoKopoSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!secret) return true;
  if (!signatureHeader) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(signatureHeader.trim(), "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const webhookSecret = process.env.KOPOKOPO_WEBHOOK_SECRET?.trim() ?? "";
    const signatureHeader = request.headers.get("x-kopokopo-signature");

    if (!verifyKopoKopoSignature(rawBody, signatureHeader, webhookSecret)) {
      return NextResponse.json(
        { error: "Invalid Kopo Kopo webhook signature." },
        { status: 401 }
      );
    }

    let payload: KopoKopoWebhookPayload;
    try {
      payload = JSON.parse(rawBody) as KopoKopoWebhookPayload;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON webhook payload." },
        { status: 400 }
      );
    }

    const resource = payload.event?.resource;
    const attrMeta = payload.data?.attributes?.metadata;
    const meta = resource?.metadata ?? attrMeta;
    const shortCode = meta?.short_code?.trim();
    const orderId = meta?.order_id?.trim();

    const statusText = (
      resource?.status ??
      payload.data?.attributes?.status ??
      "Success"
    ).toLowerCase();

    if (statusText === "failed" || statusText === "cancelled") {
      return NextResponse.json({ ok: true, ignored: true, status: statusText });
    }

    const serviceClient = createServiceRoleClient();
    const paymentReference =
      resource?.reference ??
      payload.data?.attributes?.event?.resource?.reference ??
      resource?.id ??
      payload.data?.id ??
      payload.id ??
      `K2-${Date.now()}`;

    const orderQuery = serviceClient.from("orders").select("*");
    const { data: order, error: orderError } = orderId
      ? await orderQuery.eq("id", orderId).maybeSingle()
      : shortCode
        ? await orderQuery.eq("short_code", shortCode).maybeSingle()
        : await orderQuery.eq("payment_reference", paymentReference).maybeSingle();

    if (orderError || !order) {
      return NextResponse.json(
        { error: "Matching escrow order not found." },
        { status: 404 }
      );
    }

    const typedOrder = order as Order;
    if (typedOrder.status === "paid_held") {
      return NextResponse.json({
        ok: true,
        already_processed: true,
        order_id: typedOrder.id,
      });
    }

    const rawPhone =
      resource?.sender_phone_number ??
      payload.data?.attributes?.event?.resource?.sender_phone_number ??
      typedOrder.buyer_phone ??
      "";
    const buyerPhone = normalizeKenyanPhone(rawPhone) ?? typedOrder.buyer_phone;
    if (!buyerPhone) {
      return NextResponse.json(
        { error: "Missing valid buyer phone number on order or webhook." },
        { status: 400 }
      );
    }

    const rawMethod = meta?.payment_method ?? typedOrder.payment_method;
    const paymentMethod: PaymentMethod =
      rawMethod === "airtel_money"
        ? "airtel_money"
        : rawMethod === "card"
          ? "card"
          : "mpesa";

    const settled = await settlePaidOrderAndNotify({
      serviceClient,
      order: typedOrder,
      buyerPhone,
      paymentMethod,
      paymentReference,
    });

    if (!settled) {
      return NextResponse.json({
        ok: true,
        already_processed: true,
        order_id: typedOrder.id,
      });
    }

    return NextResponse.json({
      ok: true,
      order_id: settled.order.id,
      short_code: settled.order.short_code,
      payment_method: paymentMethod,
      payment_reference: paymentReference,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unexpected error processing Kopo Kopo webhook.",
      },
      { status: 500 }
    );
  }
}
