"use client";

import { useEffect, useState } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  Loader2,
  Lock,
  MessageSquareLock,
  Phone,
  ShieldCheck,
  Smartphone,
  Truck,
} from "lucide-react";
import {
  calculateEscrowBreakdown,
  formatKes,
  normalizeKenyanPhone,
} from "@/lib/escrow";
import { createClient } from "@/lib/supabase/client";
import type { Order, OrderStatus } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: "created", label: "Order" },
  { key: "paid_held", label: "Held" },
  { key: "dispatched", label: "On Way" },
  { key: "completed", label: "Released" },
];

const STEP_INDEX: Record<OrderStatus, number> = {
  created: 0,
  paid_held: 1,
  dispatched: 2,
  completed: 3,
  rejected: 1,
  disputed: 2,
  refunded: 1,
};

export function BuyerEscrowClient({
  initialOrder,
  defaultBuyerPhone = "",
}: {
  initialOrder: Order;
  defaultBuyerPhone?: string;
}) {
  const [order, setOrder] = useState<Order>(initialOrder);
  const [buyerPhone, setBuyerPhone] = useState(defaultBuyerPhone);
  const [loading, setLoading] = useState(false);
  const [confirmReject, setConfirmReject] = useState(false);
  const [testPin, setTestPin] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`buyer-order-${order.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${order.id}`,
        },
        (payload) => {
          setOrder(payload.new as Order);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [order.id]);

  const breakdown = calculateEscrowBreakdown(
    order.price_kes,
    order.delivery_fee_kes,
    order.fee_payer
  );

  const currentStep = STEP_INDEX[order.status];
  const isBuyerPayingFee =
    order.fee_payer === "buyer" || order.fee_payer === "split";

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const normalized = normalizeKenyanPhone(buyerPhone);
    if (!normalized) {
      setError(
        "Enter a valid Kenyan M-Pesa number (e.g. 254712345678 or 0712345678)."
      );
      return;
    }

    setLoading(true);
    try {
      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const response = await fetch(`${apiUrl}/api/payments/stk-push`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          short_code: order.short_code,
          buyer_phone: normalized,
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        test_pin?: string;
        order?: Order;
      };

      if (!response.ok || !payload.order) {
        setError(payload.error ?? "M-Pesa STK Push could not be initiated.");
        return;
      }

      if (payload.test_pin) {
        setTestPin(payload.test_pin);
      }
      setOrder(payload.order);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to initiate M-Pesa payment."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmDelivery() {
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: rpcError } = await supabase.rpc(
        "confirm_order_delivery",
        { p_short_code: order.short_code }
      );

      if (rpcError || !data) {
        setError(rpcError?.message ?? "Unable to confirm delivery.");
        return;
      }

      setOrder(data as Order);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to confirm delivery."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleRejectAtGate() {
    setError(null);
    setLoading(true);
    try {
      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const response = await fetch(`${apiUrl}/api/orders/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ short_code: order.short_code }),
      });

      const payload = (await response.json()) as {
        error?: string;
        order?: Order;
      };

      if (!response.ok || !payload.order) {
        setError(payload.error ?? "Unable to reject order.");
        return;
      }

      setOrder(payload.order);
      setConfirmReject(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject order.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh bg-slate-50 pb-8">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <span className="block text-sm font-bold leading-none text-slate-900">
                PayOnDrop Escrow
              </span>
              <span className="text-[11px] text-slate-500">
                Protected Pay-on-Delivery
              </span>
            </div>
          </div>
          <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-600">
            p/{order.short_code}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-3.5 px-3.5 pt-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                Escrow Order
              </p>
              <h1 className="mt-0.5 text-lg font-bold leading-snug text-slate-900">
                {order.item_name}
              </h1>
            </div>
            <StatusBadge status={order.status} />
          </div>

          {order.status !== "rejected" && (
            <div className="mt-4 grid grid-cols-4 gap-1.5">
              {STEPS.map((step, index) => {
                const done = index <= currentStep;
                return (
                  <div key={step.key} className="text-center">
                    <div
                      className={`h-1.5 rounded-full ${
                        done ? "bg-emerald-600" : "bg-slate-200"
                      }`}
                    />
                    <span
                      className={`mt-1 block text-[10px] font-semibold ${
                        done ? "text-emerald-800" : "text-slate-400"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Price Breakdown */}
          <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Item Price</span>
              <span className="font-medium text-slate-900">
                {formatKes(order.price_kes)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Delivery Fee</span>
              <span className="font-medium text-slate-900">
                {formatKes(order.delivery_fee_kes)}
              </span>
            </div>
            {isBuyerPayingFee ? (
              <div className="flex justify-between text-slate-600">
                <span>
                  PayOnDrop Fee (
                  {order.fee_payer === "split" ? "Split 50-50" : "0.8% Escrow"})
                </span>
                <span className="font-medium text-slate-900">
                  {formatKes(breakdown.buyerFeeKes)}
                </span>
              </div>
            ) : (
              <div className="flex justify-between text-slate-500">
                <span>PayOnDrop Escrow Fee</span>
                <span className="font-medium text-emerald-700">
                  KES 0 (Seller pays)
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
              <span>Total</span>
              <span className="text-emerald-700">
                {formatKes(order.buyer_total_kes)}
              </span>
            </div>
          </div>

          {error && (
            <div className="mt-3.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {/* created -> Pay Safely with M-Pesa */}
          {order.status === "created" && (
            <form onSubmit={handlePay} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="buyer_phone"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  M-Pesa Phone Number
                </label>
                <div className="relative mt-1.5">
                  <Smartphone className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-slate-400" />
                  <input
                    id="buyer_phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    placeholder="254712345678"
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-3.5 pl-10 font-mono text-base text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
                Pay Safely with M-Pesa
              </button>

              <p className="text-center text-[11px] leading-relaxed text-slate-500">
                Money stays in PayOnDrop escrow until the rider delivers and you
                share your 4-digit Release PIN.
              </p>
            </form>
          )}

          {/* paid_held -> Release PIN sent via SMS + Reject Item at Gate */}
          {(order.status === "paid_held" || order.status === "dispatched") && (
            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-start gap-2.5">
                  <MessageSquareLock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                  <div>
                    <p className="text-sm font-bold text-emerald-950">
                      Payment Held Safely in Escrow
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-emerald-900">
                      Your <strong>4-digit Release PIN</strong> has been sent
                      via SMS to{" "}
                      <span className="font-mono font-semibold">
                        {order.buyer_phone ?? "your M-Pesa number"}
                      </span>
                      . Only share this PIN with the rider after inspecting your
                      item.
                    </p>
                    {testPin && (
                      <p className="mt-2 inline-block rounded-lg border border-dashed border-amber-400 bg-amber-50 px-2.5 py-1.5 font-mono text-xs font-bold text-amber-900">
                        DEV MODE · Simulated SMS Release PIN: {testPin}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {order.status === "dispatched" && (
                <div className="rounded-xl border border-sky-200 bg-sky-50 p-3.5 text-xs text-sky-900">
                  <div className="flex items-center gap-2 font-bold">
                    <Truck className="h-4 w-4" />
                    Rider Dispatched
                  </div>
                  {order.rider_phone && (
                    <p className="mt-1 flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5" />
                      Rider:{" "}
                      <a
                        href={`tel:+${order.rider_phone}`}
                        className="font-mono font-bold underline"
                      >
                        +{order.rider_phone}
                      </a>
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleConfirmDelivery}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    Confirm Delivery & Release Funds
                  </button>
                </div>
              )}

              {!confirmReject ? (
                <button
                  type="button"
                  onClick={() => setConfirmReject(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
                >
                  <AlertOctagon className="h-4 w-4" />
                  Reject Item at Gate
                </button>
              ) : (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5">
                  <p className="text-xs font-semibold text-rose-900">
                    Reject this item and initiate an escrow refund?
                  </p>
                  <div className="mt-2.5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmReject(false)}
                      className="flex-1 rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700"
                    >
                      Keep Order
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleRejectAtGate}
                      className="flex-1 rounded-lg bg-rose-600 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                    >
                      {loading ? "Processing..." : "Yes, Reject Item"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {order.status === "completed" && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Delivery Confirmed
              </div>
              <p className="mt-1 text-xs text-emerald-800">
                Funds ({formatKes(order.seller_payout_kes)}) have been released
                to the seller. Thank you for using PayOnDrop!
              </p>
            </div>
          )}

          {order.status === "rejected" && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <div className="flex items-center gap-2 font-bold">
                <AlertOctagon className="h-4 w-4 text-rose-600" />
                Item Rejected at Gate
              </div>
              <p className="mt-1 text-xs text-rose-800">
                This order has been marked as rejected. Your escrow refund to{" "}
                <span className="font-mono font-semibold">
                  {order.buyer_phone ?? "M-Pesa"}
                </span>{" "}
                has been initiated.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
