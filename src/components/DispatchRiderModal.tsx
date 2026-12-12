"use client";

import { useEffect, useState } from "react";
import { Loader2, Truck, X } from "lucide-react";
import { formatKes, formatOrderNumber, normalizeKenyanPhone } from "@/lib/escrow";
import { createClient } from "@/lib/supabase/client";
import type { Order } from "@/lib/types";

interface DispatchRiderModalProps {
  order: Order | null;
  onClose: () => void;
  onDispatched: (updatedOrder: Order) => void;
}

export function DispatchRiderModal({
  order,
  onClose,
  onDispatched,
}: DispatchRiderModalProps) {
  const [riderPhone, setRiderPhone] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (order) {
      setBuyerEmail(order.buyer_email ?? "");
      setError(null);
    }
  }, [order]);

  if (!order) return null;

  async function handleDispatch(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    setError(null);

    const normalized = normalizeKenyanPhone(riderPhone);
    if (!normalized) {
      setError("Enter a valid phone number (e.g. 254712345678 or 0712345678).");
      return;
    }

    const trimmedBuyerEmail = buyerEmail.trim();
    if (trimmedBuyerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedBuyerEmail)) {
      setError("Enter a valid buyer email address.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setError("Session expired. Please sign in again.");
        return;
      }

      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const response = await fetch(`${apiUrl}/api/orders/dispatch`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          order_id: order.id,
          rider_phone: normalized,
          ...(trimmedBuyerEmail ? { buyer_email: trimmedBuyerEmail } : {}),
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        order?: Order;
      };

      if (!response.ok || !payload.order) {
        setError(
          payload.error ?? "Unable to dispatch order. Refresh and try again."
        );
        return;
      }

      onDispatched(payload.order);
      setRiderPhone("");
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to dispatch rider."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dispatch-modal-title"
    >
      <div className="w-full max-w-md rounded-t-3xl border border-teal-950/60 bg-[#090D16] p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFB300]/15 text-[#FFB300]">
              <Truck className="h-5 w-5" />
            </span>
            <div>
              <h3
                id="dispatch-modal-title"
                className="text-base font-bold text-white"
              >
                Dispatch Order
              </h3>
              <p className="text-xs text-slate-400">
                Order{" "}
                <span className="font-mono font-semibold text-slate-200">
                  {formatOrderNumber(order.short_code)}
                </span>{" "}
                &middot;{" "}
                {formatKes(
                  Number(order.item_price) + Number(order.delivery_fee)
                )}{" "}
                payout
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-neutral-800 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-1 rounded-xl border border-neutral-800 bg-black p-3 text-xs text-slate-300">
          <p className="font-semibold text-white">{order.item_name}</p>
          {order.buyer_phone && (
            <p className="text-slate-400">
              Buyer Phone: <span className="font-mono text-slate-200">{order.buyer_phone}</span>
            </p>
          )}
          {order.buyer_email && (
            <p className="text-slate-400">
              Buyer Email: <span className="font-mono text-slate-200">{order.buyer_email}</span>
            </p>
          )}
        </div>

        <form onSubmit={handleDispatch} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="dispatch_buyer_email"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
            >
              Buyer Email (for 48h Dispatch &amp; Grace Alerts)
            </label>
            <input
              id="dispatch_buyer_email"
              type="email"
              placeholder="buyer@example.com"
              value={buyerEmail}
              onChange={(e) => setBuyerEmail(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Buyer receives an email + SMS when dispatched with the 48-hour
              delivery timer link.
            </p>
          </div>
          <div>
            <label
              htmlFor="rider_phone"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
            >
              Courier / Delivery Contact Phone
            </label>
            <input
              id="rider_phone"
              type="tel"
              inputMode="tel"
              required
              autoFocus
              placeholder="254712345678"
              value={riderPhone}
              onChange={(e) => setRiderPhone(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 font-mono text-sm text-white outline-none transition focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Format: 2547XXXXXXXX (or 07XXXXXXXX — auto-formatted). Your
              Rider, Courier, Postal, Matatu parcel, or Handover contact receives the PIN link.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-[#FF3B30]/40 bg-[#FF3B30]/10 px-3.5 py-2.5 text-xs font-medium text-[#FF3B30]">
              {error}
            </div>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-neutral-800 bg-black px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-neutral-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#00C853] px-4 py-2.5 text-sm font-bold text-black shadow-sm hover:bg-[#10B981] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm Dispatch
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
