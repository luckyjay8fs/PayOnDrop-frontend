import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { normalizeKenyanPhone } from "@/lib/escrow";
import { createClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { PayoutChannel } from "@/lib/types";

export const dynamic = "force-dynamic";

const MIN_WITHDRAWAL_KES = 100;
const MAX_WITHDRAWAL_KES = 250_000;
const KOPO_KOPO_OUTBOUND_FEE_KES = 50;

interface WithdrawRequestBody {
  amount?: unknown;
  payout_channel?: unknown;
  payout_destination?: unknown;
  mpesa_phone?: unknown;
}

function resolvePayoutChannel(raw: unknown): PayoutChannel | null {
  if (raw === undefined || raw === null || raw === "") return "mpesa";
  if (raw === "mpesa" || raw === "airtel_money" || raw === "card_bank") {
    return raw;
  }
  return null;
}

export async function POST(request: Request) {
  try {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
      return NextResponse.json(
        { error: "Server configuration error: SUPABASE_SERVICE_ROLE_KEY is missing." },
        { status: 500 }
      );
    }

    const serviceClient = createServiceRoleClient();

    // Authenticate caller via Bearer token or Next.js Supabase session cookie
    const authHeader = request.headers.get("authorization") ?? "";
    const bearerToken = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";

    let userId: string | null = null;
    if (bearerToken) {
      const { data, error } = await serviceClient.auth.getUser(bearerToken);
      if (!error && data.user) {
        userId = data.user.id;
      }
    } else {
      const supabase = await createClient();
      const { data, error } = await supabase.auth.getUser();
      if (!error && data.user) {
        userId = data.user.id;
      }
    }

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let rawBody: WithdrawRequestBody;
    try {
      rawBody = (await request.json()) as WithdrawRequestBody;
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const amount = Number(rawBody.amount);
    if (!Number.isFinite(amount) || amount < MIN_WITHDRAWAL_KES) {
      return NextResponse.json(
        { error: `Minimum withdrawal is KES ${MIN_WITHDRAWAL_KES}.` },
        { status: 400 }
      );
    }

    if (amount > MAX_WITHDRAWAL_KES) {
      return NextResponse.json(
        { error: `Maximum single M-Pesa withdrawal is KES ${MAX_WITHDRAWAL_KES.toLocaleString()}.` },
        { status: 400 }
      );
    }

    const payoutChannel = resolvePayoutChannel(rawBody.payout_channel);
    if (!payoutChannel) {
      return NextResponse.json(
        { error: "Invalid payout_channel. Use 'mpesa', 'airtel_money', or 'card_bank'." },
        { status: 400 }
      );
    }

    const rawDestination =
      typeof rawBody.payout_destination === "string"
        ? rawBody.payout_destination.trim()
        : typeof rawBody.mpesa_phone === "string"
          ? rawBody.mpesa_phone.trim()
          : "";

    let resolvedDestination: string | null = null;
    if (payoutChannel === "mpesa" || payoutChannel === "airtel_money") {
      resolvedDestination = normalizeKenyanPhone(rawDestination);
      if (!resolvedDestination) {
        return NextResponse.json(
          {
            error:
              payoutChannel === "airtel_money"
                ? "Valid Kenyan Airtel Money phone number (2547... or 07...) is required."
                : "Valid Kenyan M-Pesa phone number (2547... or 07...) is required.",
          },
          { status: 400 }
        );
      }
    } else {
      if (rawDestination.length < 4) {
        return NextResponse.json(
          { error: "Valid bank account or card reference (min 4 characters) is required." },
          { status: 400 }
        );
      }
      resolvedDestination = rawDestination;
    }

    const roundedAmount = Math.round(amount * 100) / 100;

    // Fetch current balance with service role
    const { data: profile, error: profileError } = await serviceClient
      .from("profiles")
      .select("wallet_balance")
      .eq("id", userId)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json({ error: "User profile not found." }, { status: 404 });
    }

    const currentBalance = Number(
      (profile as { wallet_balance: number | string }).wallet_balance ?? 0
    );

    if (currentBalance < roundedAmount) {
      return NextResponse.json(
        { error: "Insufficient wallet balance." },
        { status: 400 }
      );
    }

    const expectedNewBalance =
      Math.round((currentBalance - roundedAmount) * 100) / 100;

    // Atomic compare-and-swap deduction on profiles.wallet_balance to prevent race conditions
    const { data: updatedProfile, error: deductError } = await serviceClient
      .from("profiles")
      .update({ wallet_balance: expectedNewBalance })
      .eq("id", userId)
      .eq("wallet_balance", currentBalance)
      .gte("wallet_balance", roundedAmount)
      .select("wallet_balance")
      .maybeSingle();

    if (deductError) {
      return NextResponse.json(
        { error: deductError.message || "Failed to deduct wallet balance." },
        { status: 500 }
      );
    }

    if (!updatedProfile) {
      return NextResponse.json(
        { error: "Wallet balance changed concurrently. Please try again." },
        { status: 409 }
      );
    }

    const newBalance = Number(
      (updatedProfile as { wallet_balance: number | string }).wallet_balance ??
        expectedNewBalance
    );
    const netPayout =
      Math.round((roundedAmount - KOPO_KOPO_OUTBOUND_FEE_KES) * 100) / 100;

    const useMockGateway =
      (process.env.USE_MOCK_GATEWAY ?? "true").trim().toLowerCase() === "true";

    if (useMockGateway) {
      // Simulate Kopo Kopo POST /api/v1/payments outbound payout
      console.log(
        `[MOCK KOPO KOPO PAYOUT] Sent KES ${netPayout} via ${payoutChannel} to ${resolvedDestination}`
      );
    } else {
      // TODO: Live Kopo Kopo K2 Connect V2 Pay API
      const kopoBaseUrl =
        process.env.KOPOKOPO_BASE_URL?.trim() || "https://sandbox.kopokopo.com";
      const kopoClientId = process.env.KOPOKOPO_CLIENT_ID?.trim() ?? "";
      const kopoClientSecret = process.env.KOPOKOPO_CLIENT_SECRET?.trim() ?? "";

      if (!kopoClientId || !kopoClientSecret) {
        // Roll back wallet deduction if live gateway credentials are missing
        await serviceClient
          .from("profiles")
          .update({ wallet_balance: currentBalance })
          .eq("id", userId);

        return NextResponse.json(
          { error: "Kopo Kopo live credentials are not configured." },
          { status: 500 }
        );
      }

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
        await serviceClient
          .from("profiles")
          .update({ wallet_balance: currentBalance })
          .eq("id", userId);

        return NextResponse.json(
          { error: "Kopo Kopo authentication failed." },
          { status: 502 }
        );
      }

      const payRes = await fetch(`${kopoBaseUrl}/api/v1/payments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${tokenData.access_token}`,
        },
        body: JSON.stringify({
          destination_type:
            payoutChannel === "card_bank" ? "bank_account" : "mobile_wallet",
          destination_reference:
            payoutChannel === "card_bank"
              ? resolvedDestination
              : `+${resolvedDestination}`,
          amount: {
            currency: "KES",
            value: netPayout,
          },
          metadata: {
            user_id: userId,
            payout_channel: payoutChannel,
            withdrawal_ref: `WD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          },
        }),
      });

      if (!payRes.ok) {
        await serviceClient
          .from("profiles")
          .update({ wallet_balance: currentBalance })
          .eq("id", userId);

        const errText = await payRes.text();
        return NextResponse.json(
          {
            error: `Kopo Kopo outbound transfer failed: ${errText || payRes.statusText}`,
          },
          { status: 502 }
        );
      }
    }

    const { error: txError } = await serviceClient
      .from("wallet_transactions")
      .insert({
        user_id: userId,
        order_id: null,
        type: "withdrawal",
        amount: roundedAmount,
        status: "completed",
        payout_channel: payoutChannel,
        payout_destination: resolvedDestination,
      });

    if (txError) {
      return NextResponse.json(
        { error: txError.message || "Failed to log withdrawal transaction." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      withdrawn: roundedAmount,
      fee: KOPO_KOPO_OUTBOUND_FEE_KES,
      net_sent: netPayout,
      new_balance: newBalance,
      payout_channel: payoutChannel,
      payout_destination: resolvedDestination,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unexpected error processing wallet withdrawal.",
      },
      { status: 500 }
    );
  }
}
