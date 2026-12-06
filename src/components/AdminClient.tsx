"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ImageOff,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { formatKes } from "@/lib/escrow";
import { createClient } from "@/lib/supabase/client";
import type { Order, OrderEvent, PayoutLog } from "@/lib/types";

interface AdminClientProps {
  initialOrders: Order[];
  initialEvents: OrderEvent[];
  initialPayoutLogs: PayoutLog[];
  adminEmail: string;
}

type AdminTab = "disputes" | "ledger";

export function AdminClient({
  initialOrders,
  initialEvents,
  initialPayoutLogs,
  adminEmail,
}: AdminClientProps) {
  const [tab, setTab] = useState<AdminTab>("disputes");
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [events] = useState<OrderEvent[]>(initialEvents);
  const [payoutLogs, setPayoutLogs] = useState<PayoutLog[]>(initialPayoutLogs);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const disputeOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.status === "disputed" || o.status === "rejected"
      ),
    [orders]
  );

  const eventsByOrder = useMemo(() => {
    const map = new Map<string, OrderEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.order_id) ?? [];
      list.push(ev);
      map.set(ev.order_id, list);
    }
    return map;
  }, [events]);

  const ledgerStats = useMemo(() => {
    const completed = orders.filter((o) => o.status === "completed");
    const totalVolumeKes = completed.reduce(
      (sum, o) => sum + o.buyer_total_kes,
      0
    );
    const totalFeeEarningsKes = completed.reduce(
      (sum, o) => sum + o.payondrop_fee_kes,
      0
    );
    const failedPayouts = payoutLogs.filter((p) => p.status === "failed");
    return {
      totalVolumeKes,
      totalFeeEarningsKes,
      completedCount: completed.length,
      failedPayouts,
    };
  }, [orders, payoutLogs]);

  async function getAccessToken(): Promise<string> {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) {
      throw new Error("Admin session expired. Please sign in again.");
    }
    return session.access_token;
  }

  async function handleResolveDispute(
    orderId: string,
    resolution: "release_seller" | "refund_buyer"
  ) {
    setError(null);
    setBusyId(orderId);
    try {
      const token = await getAccessToken();
      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const res = await fetch(`${apiUrl}/api/admin/orders/${orderId}/resolve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ resolution }),
      });

      const payload = (await res.json()) as {
        error?: string;
        order?: Order;
      };

      if (!res.ok || !payload.order) {
        setError(payload.error ?? "Failed to resolve dispute.");
        return;
      }

      setOrders((prev) =>
        prev.map((o) => (o.id === payload.order!.id ? payload.order! : o))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to resolve dispute."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleRetryPayout(payoutId: string) {
    setError(null);
    setBusyId(payoutId);
    try {
      const token = await getAccessToken();
      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const res = await fetch(
        `${apiUrl}/api/admin/payouts/${payoutId}/retry`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const payload = (await res.json()) as {
        error?: string;
        payoutLog?: PayoutLog;
      };

      if (!res.ok || !payload.payoutLog) {
        setError(payload.error ?? "Failed to retry payout/webhook.");
        return;
      }

      setPayoutLogs((prev) =>
        prev.map((p) =>
          p.id === payload.payoutLog!.id ? payload.payoutLog! : p
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to retry payout/webhook."
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-dvh bg-slate-50 pb-12">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <ShieldAlert className="h-5 w-5" />
            </span>
            <div>
              <span className="block text-sm font-bold leading-none text-slate-900">
                PayOnDrop Admin
              </span>
              <span className="text-[11px] text-slate-500">{adminEmail}</span>
            </div>
          </div>

          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 pt-5">
        <div className="flex gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setTab("disputes")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === "disputes"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            Dispute Queue ({disputeOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("ledger")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === "ledger"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            <Wallet className="h-4 w-4" />
            Platform Ledger
            {ledgerStats.failedPayouts.length > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {ledgerStats.failedPayouts.length}
              </span>
            )}
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        {tab === "disputes" && (
          <section className="space-y-4">
            {disputeOrders.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                <h2 className="mt-2 text-base font-bold text-slate-900">
                  Dispute Queue Empty
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  No orders currently have status{" "}
                  <code className="font-mono">disputed</code> or{" "}
                  <code className="font-mono">rejected</code>.
                </p>
              </div>
            ) : (
              disputeOrders.map((order) => {
                const orderEvents = eventsByOrder.get(order.id) ?? [];
                const isBusy = busyId === order.id;

                return (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-500">
                            p/{order.short_code}
                          </span>
                          <StatusBadge status={order.status} />
                        </div>
                        <h3 className="mt-1 text-base font-bold text-slate-900">
                          {order.item_name}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Buyer Total: {formatKes(order.buyer_total_kes)} &middot;
                          Seller Payout: {formatKes(order.seller_payout_kes)}
                        </p>
                        {order.dispute_reason && (
                          <p className="mt-1.5 text-xs text-slate-700">
                            <span className="font-semibold">Reason:</span>{" "}
                            {order.dispute_reason}
                          </p>
                        )}
                      </div>

                      <div className="text-right text-[11px] text-slate-500">
                        {order.buyer_phone && (
                          <div>Buyer: +{order.buyer_phone}</div>
                        )}
                        {order.rider_phone && (
                          <div>Rider: +{order.rider_phone}</div>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      {/* Buyer Uploaded Photo */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Buyer Uploaded Photo
                        </p>
                        {order.dispute_photo_url ? (
                          <a
                            href={order.dispute_photo_url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-2 block overflow-hidden rounded-lg border border-slate-200 bg-white"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={order.dispute_photo_url}
                              alt={`Dispute evidence for ${order.short_code}`}
                              className="h-44 w-full object-cover"
                            />
                          </a>
                        ) : (
                          <div className="mt-2 flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white text-slate-400">
                            <ImageOff className="h-5 w-5" />
                            <span className="mt-1 text-xs">
                              No photo uploaded
                            </span>
                          </div>
                        )}
                      </div>

                      {/* order_events Timeline */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Order Events Timeline
                        </p>
                        {orderEvents.length === 0 ? (
                          <p className="mt-2 text-xs text-slate-400">
                            No events recorded yet.
                          </p>
                        ) : (
                          <ul className="mt-2 max-h-44 space-y-2 overflow-y-auto pr-1">
                            {orderEvents.map((ev) => (
                              <li
                                key={ev.id}
                                className="flex items-start gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs ring-1 ring-slate-200/70"
                              >
                                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <div className="min-w-0 flex-1">
                                  <div className="font-semibold text-slate-800">
                                    {ev.event_type}{" "}
                                    <span className="font-normal text-slate-500">
                                      ({ev.actor_role})
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    {new Date(ev.created_at).toLocaleString()}
                                    {ev.actor_phone
                                      ? ` · +${ev.actor_phone}`
                                      : ""}
                                  </div>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleResolveDispute(order.id, "release_seller")
                        }
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {isBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        Release to Seller ({formatKes(order.seller_payout_kes)})
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleResolveDispute(order.id, "refund_buyer")
                        }
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                      >
                        {isBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <RotateCcw className="h-4 w-4" />
                        )}
                        Refund Buyer ({formatKes(order.buyer_total_kes)})
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        )}

        {tab === "ledger" && (
          <section className="space-y-5">
            {/* Summary Metrics */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <p className="text-xs font-medium text-slate-500">
                  Total Volume Processed
                </p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">
                  {formatKes(ledgerStats.totalVolumeKes)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Across {ledgerStats.completedCount} completed order
                  {ledgerStats.completedCount === 1 ? "" : "s"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <p className="text-xs font-medium text-slate-500">
                  0.8% Fee Earnings
                </p>
                <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                  {formatKes(ledgerStats.totalFeeEarningsKes)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Platform escrow fees earned
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <p className="text-xs font-medium text-slate-500">
                  Failed Webhooks / Payouts
                </p>
                <p className="mt-1 text-2xl font-extrabold text-rose-600">
                  {ledgerStats.failedPayouts.length}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Requiring manual retry
                </p>
              </div>
            </div>

            {/* Failed IntaSend Webhooks / Payouts */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900">
                Failed IntaSend Webhooks &amp; Payouts
              </h2>
              {ledgerStats.failedPayouts.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No failed IntaSend webhooks or payouts right now.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Kind</th>
                        <th className="py-2 pr-3 font-semibold">Amount</th>
                        <th className="py-2 pr-3 font-semibold">Error</th>
                        <th className="py-2 pr-3 font-semibold">Attempts</th>
                        <th className="py-2 text-right font-semibold">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ledgerStats.failedPayouts.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2.5 pr-3 font-mono uppercase text-slate-700">
                            {log.kind}
                          </td>
                          <td className="py-2.5 pr-3 font-semibold text-slate-900">
                            {formatKes(log.amount_kes)}
                          </td>
                          <td className="py-2.5 pr-3 text-rose-700">
                            {log.error_message ?? "Webhook/payout failed"}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-600">
                            {log.attempts}
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              disabled={busyId === log.id}
                              onClick={() => handleRetryPayout(log.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                            >
                              {busyId === log.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <RefreshCw className="h-3 w-3" />
                              )}
                              Manual Retry
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Platform Orders Ledger */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900">
                Orders Ledger
              </h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Code</th>
                      <th className="py-2 pr-3 font-semibold">Item</th>
                      <th className="py-2 pr-3 font-semibold">Volume</th>
                      <th className="py-2 pr-3 font-semibold">0.8% Fee</th>
                      <th className="py-2 pr-3 font-semibold">Payout</th>
                      <th className="py-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map((order) => (
                      <tr key={order.id}>
                        <td className="py-2.5 pr-3 font-mono text-slate-600">
                          p/{order.short_code}
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-slate-900">
                          {order.item_name}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-800">
                          {formatKes(order.buyer_total_kes)}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-emerald-700">
                          {formatKes(order.payondrop_fee_kes)}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-800">
                          {formatKes(order.seller_payout_kes)}
                        </td>
                        <td className="py-2.5">
                          <StatusBadge status={order.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
