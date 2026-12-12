import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { convertKesToCurrency } from "@/lib/currency";
import { formatOrderNumber, normalizeKenyanPhone } from "@/lib/escrow";
import { settlePaidOrderAndNotify } from "@/lib/payment-settlement";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { Order, PaymentMethod } from "@/lib/types";

export const dynamic = "force-dynamic";

interface StkPushBody {
  short_code?: unknown;
  buyer_phone?: unknown;
  payment_method?: unknown;
  payment_currency?: unknown;
  cardholder_name?: unknown;
  buyer_email?: unknown;
}

export async function POST(request: Request) {
  try {
    let body: StkPushBody;
    try {
      body = (await request.json()) as StkPushBody;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const shortCode =
      typeof body.short_code === "string" ? body.short_code.trim() : "";
    const normalizedPhone =
      typeof body.buyer_phone === "string"
        ? normalizeKenyanPhone(body.buyer_phone)
        : null;
    const paymentMethod: PaymentMethod =
      body.payment_method === "airtel_money"
        ? "airtel_money"
        : body.payment_method === "card"
          ? "card"
          : "mpesa";

    if (!shortCode) {
      return NextResponse.json(
        { error: "Missing order short_code." },
        { status: 400 }
      );
    }

    if (!normalizedPhone) {
      return NextResponse.json(
        { error: "Invalid Kenyan phone number. Use 2547XXXXXXXX or 07XXXXXXXX." },
        { status: 400 }
      );
    }

    const buyerEmail =
      typeof body.buyer_email === "string" ? body.buyer_email.trim() : null;

    if (paymentMethod === "card") {
      const cardholder =
        typeof body.cardholder_name === "string"
          ? body.cardholder_name.trim()
          : "";
      if (cardholder.length < 2 || !buyerEmail || !buyerEmail.includes("@")) {
        return NextResponse.json(
          {
            error:
              "Cardholder full name and valid email are required for card checkout.",
          },
          { status: 400 }
        );
      }
      // TODO: For live card acquiring, initialize Paystack / Flutterwave / Pesapal
      // hosted checkout and return { ok: true, checkout_url } before settling via webhook.
    }

    const serviceClient = createServiceRoleClient();
    const { data: order, error: fetchError } = await serviceClient
      .from("orders")
      .select("*")
      .eq("short_code", shortCode)
      .maybeSingle();

    if (fetchError || !order) {
      return NextResponse.json(
        { error: "Escrow order not found." },
        { status: 404 }
      );
    }

    const typedOrder = order as Order;
    if (
      typedOrder.status !== "requested" &&
      typedOrder.status !== "link_sent"
    ) {
      return NextResponse.json(
        { error: "This order has already been paid or closed." },
        { status: 409 }
      );
    }

    const checkoutTotalKes =
      Number(typedOrder.item_price) +
      Number(typedOrder.delivery_fee) +
      Number(typedOrder.gateway_fee) +
      Number(typedOrder.platform_fee);
    const quote =
      paymentMethod === "card"
        ? convertKesToCurrency(
            checkoutTotalKes,
            typeof body.payment_currency === "string"
              ? body.payment_currency
              : "KES"
          )
        : { currency: "KES", amount: checkoutTotalKes, fxRate: 1 };

    const kopoBaseUrl =
      process.env.KOPOKOPO_BASE_URL?.trim() || "https://sandbox.kopokopo.com";
    const kopoClientId = process.env.KOPOKOPO_CLIENT_ID?.trim() ?? "";
    const kopoClientSecret = process.env.KOPOKOPO_CLIENT_SECRET?.trim() ?? "";
    const kopoTillNumber = process.env.KOPOKOPO_TILL_NUMBER?.trim() ?? "";

    const useMock =
      (process.env.USE_MOCK_GATEWAY ?? "true").trim().toLowerCase() === "true" ||
      !kopoClientId ||
      !kopoClientSecret ||
      !kopoTillNumber;

    let paymentReference: string;

    if (!useMock) {
      const tokenRes = await fetch(`${kopoBaseUrl}/oauth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: kopoClientId,
          client_secret: kopoClientSecret,
          grant_type: "client_credentials",
        }).toString(),
      });
      const tokenData = (await tokenRes.json()) as { access_token?: string };
      if (!tokenRes.ok || !tokenData.access_token) {
        return NextResponse.json(
          { error: "Kopo Kopo authentication failed." },
          { status: 502 }
        );
      }

      const stkRes = await fetch(`${kopoBaseUrl}/api/v1/incoming_payments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${tokenData.access_token}`,
        },
        body: JSON.stringify({
          payment_channel:
            paymentMethod === "airtel_money"
              ? "Airtel Money"
              : paymentMethod === "card"
                ? "Card"
                : "M-PESA STK Push",
          till_number: kopoTillNumber,
          subscriber: { phone_number: `+${normalizedPhone}` },
          amount: { currency: "KES", value: checkoutTotalKes },
          metadata: {
            short_code: typedOrder.short_code,
            order_id: typedOrder.id,
            order_number: formatOrderNumber(typedOrder.short_code),
          },
        }),
      });

      if (!stkRes.ok) {
        const errBody = await stkRes.text();
        return NextResponse.json(
          {
            error: `Kopo Kopo STK Push failed: ${errBody || stkRes.statusText}`,
          },
          { status: 502 }
        );
      }

      paymentReference =
        stkRes.headers.get("location")?.split("/").pop() ??
        `K2-${typedOrder.short_code.toUpperCase()}`;

      // Save pending Kopo Kopo reference and payment_method until webhook confirms
      await serviceClient
        .from("orders")
        .update({
          buyer_phone: normalizedPhone,
          payment_method: paymentMethod,
          payment_reference: paymentReference,
          payment_currency: quote.currency,
          payment_amount: quote.amount,
          fx_rate: quote.fxRate,
          kopo_kopo_ref: paymentReference,
        })
        .eq("id", typedOrder.id);

      return NextResponse.json({
        ok: true,
        mode: "live",
        pending_webhook: true,
        payment_method: paymentMethod,
        payment_reference: paymentReference,
      });
    }

    paymentReference = `K2MOCK-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const settled = await settlePaidOrderAndNotify({
      serviceClient,
      order: typedOrder,
      buyerPhone: normalizedPhone,
      paymentMethod,
      paymentReference,
      paymentCurrency: quote.currency,
      paymentAmount: quote.amount,
      fxRate: quote.fxRate,
      buyerEmail,
    });

    if (!settled) {
      return NextResponse.json(
        { error: "Order could not be settled (already paid or updated)." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      ok: true,
      mode: "mock",
      payment_method: paymentMethod,
      payment_reference: paymentReference,
      test_pin: settled.releasePin,
      sms: settled.buyerSms,
      seller_sms: settled.sellerSms,
      order: settled.order,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unexpected error initiating STK push.",
      },
      { status: 500 }
    );
  }
}
