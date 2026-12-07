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
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { formatKes } from "@/lib/escrow";
import type { Order, OrderEvent, WalletTransaction } from "@/lib/types";

interface AdminClientProps {
  initialOrders: Order[];
  initialEvents: OrderEvent[];
  initialWalletTransactions: WalletTransaction[];
  platformRevenueBalance: number;
  adminEmail: string;
}

type AdminTab = "disputes" | "ledger";

export function AdminClient({
  initialOrders,
  initialEvents,
  initialWalletTransactions,
  platformRevenueBalance,
  adminEmail,
}: AdminClientProps) {
  const [tab, setTab] = useState<AdminTab>("disputes");
  const [orders] = useState<Order[]>(initialOrders);
  const [events] = useState<OrderEvent[]>(initialEvents);
  const [walletTxs] = useState<WalletTransaction[]>(initialWalletTransactions);
  const [sweeping, setSweeping] = useState(false);
  const [sweepMessage, setSweepMessage] = useState<string | null>(null);
  const [revenueBalance, setRevenueBalance] = useState(platformRevenueBalance);

  const rejectedOrders = useMemo(
    () => orders.filter((o) => o.status === "rejected"),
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
      (sum, o) =>
        sum +
        Number(o.item_price) +
        Number(o.delivery_fee) +
        Number(o.gateway_fee) +
        Number(o.platform_fee),
      0
    );
    const totalFeeEarningsKes = completed.reduce(
      (sum, o) => sum + Number(o.platform_fee),
      0
    );
    return {
      totalVolumeKes,
      totalFeeEarningsKes,
      completedCount: completed.length,
    };
  }, [orders]);

  async function handleSweepRevenue() {
    setSweepMessage(null);
    setSweeping(true);
    try {
      const { createClient } = await import("@/lib/supabase/client");
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setSweepMessage("Admin session expired.");
        return;
      }

      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const res = await fetch(`${apiUrl}/api/wallet/withdraw`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ sweep_platform_revenue: true }),
      });

      const payload = (await res.json()) as {
        error?: string;
        net_payout_kes?: number;
        kopo_kopo_ref?: string;
      };

      if (!res.ok) {
        setSweepMessage(payload.error ?? "Failed to sweep revenue.");
        return;
      }

      setRevenueBalance(0);
      setSweepMessage(
        `Swept ${formatKes(payload.net_payout_kes ?? 0)} with KES 0 transfer fee (${payload.kopo_kopo_ref ?? "K2"}).`
      );
    } catch (err) {
      setSweepMessage(
        err instanceof Error ? err.message : "Failed to sweep revenue."
      );
    } finally {
      setSweeping(false);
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
            Rejected Orders ({rejectedOrders.length})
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
          </button>
        </div>

        {tab === "disputes" && (
          <section className="space-y-4">
            {rejectedOrders.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                <h2 className="mt-2 text-base font-bold text-slate-900">
                  No Rejected Orders
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Doorstep rejections automatically refund{" "}
                  <code className="font-mono">item_price</code> to the buyer
                  wallet and compensate{" "}
                  <code className="font-mono">delivery_fee</code> to the seller.
                </p>
              </div>
            ) : (
              rejectedOrders.map((order) => {
                const orderEvents = eventsByOrder.get(order.id) ?? [];
                const firstImage = order.item_images?.[0];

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
                          Item Refund: {formatKes(order.item_price)} &middot;
                          Delivery Comp: {formatKes(order.delivery_fee)} &middot;
                          Platform Fee: {formatKes(order.platform_fee)}
                        </p>
                        {order.rejection_reason && (
                          <p className="mt-1 text-xs text-rose-700">
                            <span className="font-semibold">Reason:</span>{" "}
                            {order.rejection_reason}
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
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Item Photo
                        </p>
                        {firstImage ? (
                          <a
                            href={firstImage}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-2 block overflow-hidden rounded-lg border border-slate-200 bg-white"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={firstImage}
                              alt={order.item_name}
                              className="h-40 w-full object-cover"
                            />
                          </a>
                        ) : (
                          <div className="mt-2 flex h-28 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white text-slate-400">
                            <ImageOff className="h-5 w-5" />
                            <span className="mt-1 text-xs">No photo</span>
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Order Events Timeline
                        </p>
                        {orderEvents.length === 0 ? (
                          <p className="mt-2 text-xs text-slate-400">
                            No events recorded yet.
                          </p>
                        ) : (
                          <ul className="mt-2 max-h-40 space-y-2 overflow-y-auto pr-1">
                            {orderEvents.map((ev) => (
                              <li
                                key={ev.id}
                                className="flex items-start gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs ring-1 ring-slate-200/70"
                              >
                                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <div className="min-w-0 flex-1">
                                  <div className="font-semibold text-slate-800">
                                    {ev.event_type}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    {new Date(ev.created_at).toLocaleString()}
                                  </div>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        )}

        {tab === "ledger" && (
          <section className="space-y-5">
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
                  Lifetime platform profit
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <p className="text-xs font-medium text-slate-500">
                  Available Revenue Balance
                </p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">
                  {formatKes(revenueBalance)}
                </p>
                <button
                  type="button"
                  disabled={sweeping || revenueBalance <= 0}
                  onClick={handleSweepRevenue}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {sweeping && <Loader2 className="h-3 w-3 animate-spin" />}
                  Sweep to M-Pesa (KES 0 fee)
                </button>
              </div>
            </div>

            {sweepMessage && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
                {sweepMessage}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900">
                Recent Wallet Transactions ({walletTxs.length})
              </h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Type</th>
                      <th className="py-2 pr-3 font-semibold">Amount</th>
                      <th className="py-2 pr-3 font-semibold">Status</th>
                      <th className="py-2 font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {walletTxs.slice(0, 20).map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2 pr-3 font-mono text-slate-700">
                          {tx.type}
                        </td>
                        <td className="py-2 pr-3 font-semibold text-slate-900">
                          {formatKes(tx.amount)}
                        </td>
                        <td className="py-2 pr-3 text-slate-600">
                          {tx.status}
                        </td>
                        <td className="py-2 text-slate-400">
                          {new Date(tx.created_at).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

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
                      <th className="py-2 pr-3 font-semibold">Gateway</th>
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
                          {formatKes(
                            Number(order.item_price) +
                              Number(order.delivery_fee) +
                              Number(order.gateway_fee) +
                              Number(order.platform_fee)
                          )}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-emerald-700">
                          {formatKes(order.platform_fee)}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {formatKes(order.gateway_fee)}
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
