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
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dispatch-modal-title"
    >
      <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Truck className="h-5 w-5" />
            </span>
            <div>
              <h3
                id="dispatch-modal-title"
                className="text-base font-bold text-slate-900"
              >
                Dispatch Order
              </h3>
              <p className="text-xs text-slate-500">
                Order{" "}
                <span className="font-mono font-semibold text-slate-700">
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
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          <p className="font-semibold text-slate-900">{order.item_name}</p>
          {order.buyer_phone && (
            <p className="text-slate-600">
              Buyer Phone: <span className="font-mono">{order.buyer_phone}</span>
            </p>
          )}
          {order.buyer_email && (
            <p className="text-slate-600">
              Buyer Email: <span className="font-mono">{order.buyer_email}</span>
            </p>
          )}
        </div>

        <form onSubmit={handleDispatch} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="dispatch_buyer_email"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Buyer Email (for 48h Dispatch &amp; Grace Alerts)
            </label>
            <input
              id="dispatch_buyer_email"
              type="email"
              placeholder="buyer@example.com"
              value={buyerEmail}
              onChange={(e) => setBuyerEmail(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Buyer receives an email + SMS when dispatched with the 48-hour
              delivery timer link.
            </p>
          </div>
          <div>
            <label
              htmlFor="rider_phone"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Delivery Contact Phone Number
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
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Format: 2547XXXXXXXX (or 07XXXXXXXX — auto-formatted). The
              seller&apos;s chosen delivery contact receives the PIN link.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm Order Dispatch
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
