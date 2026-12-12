"use client";

import { useState } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  Delete,
  KeyRound,
  Loader2,
  Phone,
  Truck,
} from "lucide-react";
import { PayOnDropMark } from "@/components/PayOnDropLogo";
import { StatusBadge } from "@/components/StatusBadge";
import { ThemeToggle } from "@/components/ThemeToggle";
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

  function appendDigit(digit: string) {
    if (isLocked || loading) return;
    setPin((prev) => (prev.length < 5 ? `${prev}${digit}` : prev));
  }

  function backspacePin() {
    if (isLocked || loading) return;
    setPin((prev) => prev.slice(0, -1));
  }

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
    if (!/^\d{5}$/.test(cleanPin)) {
      setError("Enter the 5-digit Release PIN from the buyer.");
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
    <div className="min-h-screen bg-black text-white pb-10">
      <header className="sticky top-0 z-20 border-b border-neutral-900 bg-black/95 backdrop-blur">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <PayOnDropMark className="h-8 w-8" />
            <div>
              <span className="block text-sm font-extrabold leading-none">
                <span className="text-white">Pay</span>
                <span className="text-[#00C853]">OnDrop</span>
              </span>
              <span className="text-[11px] text-slate-400">
                Handover PIN Verification
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <span className="rounded-lg border border-neutral-800 bg-[#090D16] px-2.5 py-1 font-mono text-xs font-bold text-[#00C853]">
              {formatOrderNumber(order.short_code)}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-4 px-4 pt-5">
        <section className="rounded-2xl border border-teal-950/60 bg-[#090D16] p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#00C853]">
                Delivery Handover
              </p>
              <h1 className="mt-0.5 text-lg font-bold leading-snug text-white">
                {order.item_name}
              </h1>
            </div>
            <StatusBadge status={order.status} />
          </div>

          {(order.status === "dispatched" || order.status === "not_received") && (
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="rider-phone"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
                >
                  Courier / Delivery Contact Phone
                </label>
                <div className="relative mt-1.5">
                  <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="rider-phone"
                    type="tel"
                    required
                    disabled={isLocked || loading}
                    placeholder="0712 345 678"
                    value={riderPhone}
                    onChange={(e) => setRiderPhone(e.target.value)}
                    className="w-full rounded-xl border border-neutral-800 bg-black py-3 pr-3.5 pl-10 font-mono text-base text-white outline-none focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20 disabled:opacity-50"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="release-pin"
                    className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-[#00C853]" />
                    5-Digit Buyer Release PIN
                  </label>
                  <span className="text-[11px] font-semibold text-[#FFB300]">
                    {Math.max(0, 3 - attemptsUsed)} of 3 tries left
                  </span>
                </div>

                {/* Sunlight-readable 5-box PIN display */}
                <div className="mt-2 grid grid-cols-5 gap-2">
                  {[0, 1, 2, 3, 4].map((slot) => {
                    const char = pin[slot] ?? "";
                    const isActive = pin.length === slot && !isLocked;
                    return (
                      <div
                        key={slot}
                        className={`flex h-14 items-center justify-center rounded-xl border-2 bg-black font-mono text-2xl font-extrabold transition ${
                          char
                            ? "border-[#00C853] text-[#00C853] shadow-[0_0_16px_rgba(0,200,83,0.2)]"
                            : isActive
                              ? "border-[#14B8A6] text-slate-500"
                              : "border-neutral-800 text-slate-600"
                        }`}
                      >
                        {char || "•"}
                      </div>
                    );
                  })}
                </div>

                {/* Accessible keyboard input fallback */}
                <input
                  id="release-pin"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{5}"
                  maxLength={5}
                  required
                  disabled={isLocked || loading}
                  placeholder="Or type 5-digit PIN"
                  value={pin}
                  onChange={(e) =>
                    setPin(e.target.value.replace(/\D/g, "").slice(0, 5))
                  }
                  className="mt-2.5 w-full rounded-xl border border-neutral-800 bg-black py-2.5 text-center font-mono text-sm font-bold tracking-[0.35em] text-white outline-none focus:border-[#00C853] disabled:opacity-50"
                />

                {/* Large, sunlight-readable on-screen numeric keypad */}
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      disabled={isLocked || loading}
                      onClick={() => appendDigit(digit)}
                      className="h-12 rounded-xl border border-neutral-800 bg-black font-mono text-xl font-extrabold text-white transition hover:border-[#00C853] hover:text-[#00C853] active:scale-95 disabled:opacity-40"
                    >
                      {digit}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={isLocked || loading || pin.length === 0}
                    onClick={() => setPin("")}
                    className="h-12 rounded-xl border border-neutral-800 bg-black text-xs font-bold uppercase tracking-wide text-slate-400 transition hover:text-white active:scale-95 disabled:opacity-40"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={isLocked || loading}
                    onClick={() => appendDigit("0")}
                    className="h-12 rounded-xl border border-neutral-800 bg-black font-mono text-xl font-extrabold text-white transition hover:border-[#00C853] hover:text-[#00C853] active:scale-95 disabled:opacity-40"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    disabled={isLocked || loading || pin.length === 0}
                    onClick={backspacePin}
                    aria-label="Backspace PIN digit"
                    className="flex h-12 items-center justify-center rounded-xl border border-neutral-800 bg-black text-slate-300 transition hover:border-[#FF3B30] hover:text-[#FF3B30] active:scale-95 disabled:opacity-40"
                  >
                    <Delete className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {error && (
                <p className="rounded-xl border border-[#FF3B30]/40 bg-[#FF3B30]/10 px-3 py-2 text-xs font-medium text-[#FF3B30]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || isLocked || pin.length !== 5}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00C853] px-4 py-3.5 text-base font-extrabold text-black shadow-[0_0_20px_rgba(0,200,83,0.25)] transition hover:bg-[#10B981] disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" />
                )}
                {isLocked
                  ? "Verification Locked (Max Attempts)"
                  : "Verify PIN & Release Funds"}
              </button>
            </form>
          )}

          {order.status === "completed" && (
            <div className="mt-4 rounded-xl border border-[#00C853]/40 bg-[#00C853]/10 p-4 text-sm text-[#00C853]">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-5 w-5" />
                Delivery Verified &amp; Completed
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-200">
                Seller payout of{" "}
                <span className="font-mono font-bold text-[#00C853]">
                  {formatKes(
                    Number(order.item_price) + Number(order.delivery_fee)
                  )}
                </span>{" "}
                has been triggered. Thank you for delivering with PayOnDrop!
              </p>
              {payoutRef && (
                <p className="mt-2 font-mono text-[11px] text-[#14B8A6]">
                  Payout Ref: {payoutRef}
                </p>
              )}
            </div>
          )}

          {(order.status === "requested" ||
            order.status === "link_sent" ||
            order.status === "paid_held") && (
            <div className="mt-4 rounded-xl border border-[#FFB300]/40 bg-[#FFB300]/10 p-4 text-xs text-[#FFB300]">
              <div className="flex items-center gap-2 font-bold">
                <Truck className="h-4 w-4" />
                Order Not Dispatched Yet
              </div>
              <p className="mt-1 leading-relaxed text-slate-300">
                Ask the seller to mark this order as dispatched in their
                dashboard before verifying the buyer&apos;s Release PIN.
              </p>
            </div>
          )}

          {order.status === "rejected" && (
            <div className="mt-4 rounded-xl border border-[#FF3B30]/40 bg-[#FF3B30]/10 p-4 text-xs text-[#FF3B30]">
              <div className="flex items-center gap-2 font-bold">
                <AlertOctagon className="h-4 w-4" />
                Order Rejected on Delivery
              </div>
              <p className="mt-1 leading-relaxed text-slate-300">
                The buyer rejected this order. Return the package to the seller.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
