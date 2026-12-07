"use client";

import { useState } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  KeyRound,
  Loader2,
  Phone,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { formatKes, formatOrderNumber, normalizeKenyanPhone } from "@/lib/escrow";
import type { Order } from "@/lib/types";

export interface PublicRiderOrder {
  id: string;
  short_code: string;
  item_name: string;
  status: Order["status"];
  item_price: number;
  delivery_fee: number;
  platform_fee: number;
  pin_attempts: number;
}

interface RiderVerifyClientProps {
  initialOrder: PublicRiderOrder;
}

export function RiderVerifyClient({ initialOrder }: RiderVerifyClientProps) {
  const [order, setOrder] = useState<PublicRiderOrder>(initialOrder);
  const [riderPhone, setRiderPhone] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payoutRef, setPayoutRef] = useState<string | null>(null);

  const attemptsUsed = order.pin_attempts ?? 0;
  const isLocked = attemptsUsed >= 3;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const normalizedPhone = normalizeKenyanPhone(riderPhone);
    if (!normalizedPhone) {
      setError(
        "Enter a valid phone number (e.g. 0712345678 or 254712345678)."
      );
      return;
    }

    const cleanPin = pin.trim();
    if (!/^\d{4}$/.test(cleanPin)) {
      setError("Enter the 4-digit Release PIN from the buyer.");
      return;
    }

    setLoading(true);
    try {
      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const response = await fetch(`${apiUrl}/api/orders/verify-pin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          short_code: order.short_code,
          rider_phone: normalizedPhone,
          pin: cleanPin,
        }),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        attemptsRemaining?: number;
        order?: Order;
        payout?: { reference?: string };
      };

      if (!response.ok || !payload.order) {
        if (typeof payload.attemptsRemaining === "number") {
          setOrder((prev) => ({
            ...prev,
            pin_attempts: 3 - payload.attemptsRemaining!,
          }));
        }
        setError(payload.error ?? "PIN verification failed.");
        return;
      }

      setOrder({
        id: payload.order.id,
        short_code: payload.order.short_code,
        item_name: payload.order.item_name,
        status: payload.order.status,
        item_price: payload.order.item_price,
        delivery_fee: payload.order.delivery_fee,
        platform_fee: payload.order.platform_fee,
        pin_attempts: payload.order.pin_attempts ?? attemptsUsed + 1,
      });
      setPayoutRef(payload.payout?.reference ?? null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to verify Release PIN."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh bg-slate-50 pb-10">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <span className="block text-sm font-bold leading-none text-slate-900">
                PayOnDrop Delivery
              </span>
              <span className="text-[11px] text-slate-500">
                Delivery PIN Verification
              </span>
            </div>
          </div>
          <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-slate-700">
            {formatOrderNumber(order.short_code)}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-4 px-4 pt-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                Delivery Order
              </p>
              <h1 className="mt-0.5 text-lg font-bold leading-snug text-slate-900">
                {order.item_name}
              </h1>
            </div>
            <StatusBadge status={order.status} />
          </div>

          {(order.status === "dispatched" || order.status === "not_received") && (
            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="rider-phone"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Delivery Contact Phone Number
                </label>
                <div className="relative mt-1.5">
                  <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="rider-phone"
                    type="tel"
                    required
                    disabled={isLocked || loading}
                    placeholder="0712 345 678"
                    value={riderPhone}
                    onChange={(e) => setRiderPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-3.5 pl-9 text-base text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="release-pin"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  4-Digit Buyer Release PIN
                </label>
                <div className="relative mt-1.5">
                  <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="release-pin"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{4}"
                    maxLength={4}
                    required
                    disabled={isLocked || loading}
                    placeholder="••••"
                    value={pin}
                    onChange={(e) =>
                      setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-3.5 pl-9 text-center font-mono text-2xl font-bold tracking-[0.5em] text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:bg-slate-100"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Ask the buyer for their 4-digit SMS Release PIN after they
                  inspect the item. ({Math.max(0, 3 - attemptsUsed)} of 3
                  attempts left)
                </p>
              </div>

              {error && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || isLocked}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" />
                )}
                {isLocked
                  ? "Verification Locked (Max Attempts)"
                  : "Verify PIN & Complete Delivery"}
              </button>
            </form>
          )}

          {order.status === "completed" && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                Delivery Verified &amp; Completed
              </div>
              <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                Seller payout of{" "}
                <span className="font-semibold">
                  {formatKes(
                    Number(order.item_price) + Number(order.delivery_fee)
                  )}
                </span>{" "}
                has been triggered. Thank you for delivering with PayOnDrop!
              </p>
              {payoutRef && (
                <p className="mt-2 font-mono text-[11px] text-emerald-700">
                  Payout Ref: {payoutRef}
                </p>
              )}
            </div>
          )}

          {(order.status === "requested" ||
            order.status === "link_sent" ||
            order.status === "paid_held") && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <div className="flex items-center gap-2 font-bold">
                <Truck className="h-4 w-4 text-amber-700" />
                Order Not Dispatched Yet
              </div>
              <p className="mt-1 leading-relaxed">
                Ask the seller to mark this order as dispatched in their
                dashboard before verifying the buyer&apos;s Release PIN.
              </p>
            </div>
          )}

          {order.status === "rejected" && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
              <div className="flex items-center gap-2 font-bold">
                <AlertOctagon className="h-4 w-4 text-rose-600" />
                Order Rejected at Gate
              </div>
              <p className="mt-1 leading-relaxed">
                The buyer rejected this item. Return the package to the seller.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
