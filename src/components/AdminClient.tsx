"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  ImageOff,
  Landmark,
  Loader2,
  Lock,
  Search,
  ShieldAlert,
  Users,
  Wallet,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { PayOnDropMark } from "@/components/PayOnDropLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { formatCurrencyAmount } from "@/lib/currency";
import {
  clampDeliveryWindowHours,
  formatCountdown,
  formatDeliveryDuration,
  formatKes,
  formatOrderNumber,
  formatTimestamp,
  getGracePeriodHours,
} from "@/lib/escrow";
import { createClient } from "@/lib/supabase/client";
import type {
  Order,
  OrderEvent,
  OrderStatus,
  SellerBusinessSummary,
  WalletTransaction,
} from "@/lib/types";

interface AdminClientProps {
  initialOrders: Order[];
  initialEvents: OrderEvent[];
  initialFeeLedger: WalletTransaction[];
  initialPayoutLedger: WalletTransaction[];
  sellerBusinessMap?: Record<string, SellerBusinessSummary>;
  platformRevenueBalance: number;
  lockedEscrowKes: number;
  totalUserWalletBalance: number;
  hasServiceRoleKey: boolean;
  adminEmail: string;
}

type AdminTab = "ledger" | "disputes";

export function AdminClient({
  initialOrders,
  initialEvents,
  initialFeeLedger,
  initialPayoutLedger,
  sellerBusinessMap = {},
  platformRevenueBalance,
  lockedEscrowKes,
  totalUserWalletBalance,
  hasServiceRoleKey,
  adminEmail,
}: AdminClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("ledger");
  const [orders] = useState<Order[]>(initialOrders);
  const [events] = useState<OrderEvent[]>(initialEvents);
  const [feeLedger, setFeeLedger] =
    useState<WalletTransaction[]>(initialFeeLedger);
  const [sweeping, setSweeping] = useState(false);
  const [sweepMessage, setSweepMessage] = useState<string | null>(null);
  const [sweepError, setSweepError] = useState<string | null>(null);
  const [revenueBalance, setRevenueBalance] = useState(platformRevenueBalance);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    "all" | OrderStatus
  >("all");
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const masterFilteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== "all" && o.status !== orderStatusFilter) {
        return false;
      }
      if (!q) return true;
      const orderNo = formatOrderNumber(o.short_code).toLowerCase();
      return (
        orderNo.includes(q) ||
        o.short_code.toLowerCase().includes(q) ||
        o.item_name.toLowerCase().includes(q) ||
        (o.payment_reference ?? "").toLowerCase().includes(q) ||
        (o.buyer_phone ?? "").toLowerCase().includes(q) ||
        (o.buyer_email ?? "").toLowerCase().includes(q) ||
        (o.rider_phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderStatusFilter]);

  useEffect(() => {
    setRevenueBalance(platformRevenueBalance);
    setFeeLedger(initialFeeLedger);
  }, [platformRevenueBalance, initialFeeLedger]);

  const expectedKopoKopoBalance =
    revenueBalance + lockedEscrowKes + totalUserWalletBalance;

  const flaggedOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === "rejected" ||
          o.status === "replacement_pending" ||
          o.status === "not_received" ||
          o.status === "refunded"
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

  async function handleSweepProfit() {
    setSweepMessage(null);
    setSweepError(null);
    setSweeping(true);
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setSweepError("Admin session expired. Please sign in again.");
        return;
      }

      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const res = await fetch(`${apiUrl}/api/admin/sweep-profit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const payload = (await res.json()) as {
        error?: string;
        swept_amount_kes?: number;
        kopo_kopo_ref?: string;
      };

      if (!res.ok) {
        setSweepError(payload.error ?? "Failed to sweep profit to M-Pesa.");
        return;
      }

      setRevenueBalance(0);
      setSweepMessage(
        `Swept ${formatKes(payload.swept_amount_kes ?? 0)} to your linked settlement account with KES 0 transfer fee (${payload.kopo_kopo_ref ?? "K2"}).`
      );
      router.refresh();
    } catch (err) {
      setSweepError(
        err instanceof Error ? err.message : "Failed to sweep profit."
      );
    } finally {
      setSweeping(false);
    }
  }

  return (
    <div className="min-h-screen bg-black text-white pb-12 amoled-admin">
      <header className="sticky top-0 z-20 border-b border-neutral-900 bg-black/95 backdrop-blur">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-4 py-3 md:max-w-4xl">
          <div className="flex min-w-0 items-center gap-2.5">
            <PayOnDropMark className="h-8 w-8 shrink-0" />
            <div className="min-w-0">
              <span className="block truncate text-sm font-bold leading-none text-white">
                Admin Reconciliation
              </span>
              <span className="block truncate text-[11px] text-slate-400">
                {adminEmail}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <ThemeToggle />
            <Link
              href="/dashboard"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-800 bg-[#090D16] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-neutral-700 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-4 px-4 pt-4 md:max-w-4xl">
        {!hasServiceRoleKey && (
          <div className="rounded-xl border border-[#FFB300]/40 bg-[#FFB300]/10 px-4 py-2.5 text-xs text-[#FFB300]">
            <strong>Heads up:</strong> Set{" "}
            <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> in{" "}
            <code className="font-mono">frontend/.env.local</code> and{" "}
            <code className="font-mono">backend/.env</code> to query aggregate
            balances across all users without RLS restrictions.
          </div>
        )}

        {/* Expected Kopo Kopo Balance Banner */}
        <section className="rounded-2xl border border-[#00C853]/40 bg-[#090D16] p-5 text-white shadow-[0_0_24px_rgba(0,200,83,0.1)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00C853]">
                <Landmark className="h-4 w-4" />
                Expected Kopo Kopo Till Balance
              </div>
              <p className="mt-1 font-mono text-3xl font-extrabold tracking-tight text-white">
                {formatKes(expectedKopoKopoBalance)}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Net Profit ({formatKes(revenueBalance)}) + Locked Escrow (
                {formatKes(lockedEscrowKes)}) + User Wallets (
                {formatKes(totalUserWalletBalance)})
              </p>
            </div>
            <span className="inline-flex w-fit items-center rounded-xl border border-neutral-800 bg-black px-3 py-1.5 text-xs font-medium text-slate-300">
              Reconciliation Total
            </span>
          </div>
        </section>

        {/* 3 Core Metric Cards */}
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs">
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">
                  Net Profit (Available to Sweep)
                </p>
                <Wallet className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">
                {formatKes(revenueBalance)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                0.8% protection fee in <code className="font-mono">platform_ledger</code>
              </p>
            </div>
            <button
              type="button"
              disabled={sweeping || revenueBalance <= 0}
              onClick={handleSweepProfit}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sweeping ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ArrowUpRight className="h-3.5 w-3.5" />
              )}
              {sweeping ? "Sweeping..." : "Sweep Profit to Personal Account"}
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">
                Locked Escrow
              </p>
              <Lock className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
              {formatKes(lockedEscrowKes)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Orders in <code className="font-mono">paid_held</code>,{" "}
              <code className="font-mono">dispatched</code>,{" "}
              <code className="font-mono">not_received</code>, or{" "}
              <code className="font-mono">replacement_pending</code>
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">
                User Wallets
              </p>
              <Users className="h-4 w-4 text-sky-600" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
              {formatKes(totalUserWalletBalance)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Sum of all <code className="font-mono">profiles.wallet_balance</code>
            </p>
          </div>
        </section>

        {sweepMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
            {sweepMessage}
          </div>
        )}
        {sweepError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
            {sweepError}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setTab("ledger")}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm ${
              tab === "ledger"
                ? "bg-[#00C853] text-black shadow-xs"
                : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            <Wallet className="h-4 w-4 shrink-0" />
            <span className="truncate">Fee Ledger</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("disputes")}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm ${
              tab === "disputes"
                ? "bg-[#00C853] text-black shadow-xs"
                : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span className="truncate">Disputes ({flaggedOrders.length})</span>
          </button>
        </div>

        {tab === "ledger" && (
          <section className="space-y-5">
            {/* Recent Platform Fee Ledger */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900">
                Recent Platform Fee Ledger ({feeLedger.length})
              </h2>
              {feeLedger.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No <code className="font-mono">platform_fee</code> or{" "}
                  <code className="font-mono">admin_sweep</code> transactions yet.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Type</th>
                        <th className="py-2 pr-3 font-semibold">Order</th>
                        <th className="py-2 pr-3 font-semibold">Amount (KES)</th>
                        <th className="py-2 font-semibold">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {feeLedger.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`inline-flex rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                                tx.type === "admin_sweep"
                                  ? "bg-slate-100 text-slate-700"
                                  : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {tx.type}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-slate-600">
                            {tx.orders?.short_code
                              ? `p/${tx.orders.short_code}`
                              : "—"}
                          </td>
                          <td className="py-2.5 pr-3 font-bold text-slate-900">
                            {formatKes(tx.amount)}
                          </td>
                          <td className="py-2.5 text-slate-400">
                            {formatTimestamp(tx.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Master Order Tracking & Ledger */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-slate-900">
                  Master Order Tracker ({masterFilteredOrders.length} /{" "}
                  {orders.length})
                </h2>
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search POD-..., ref, phone, email..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                {(
                  [
                    "all",
                    "paid_held",
                    "dispatched",
                    "not_received",
                    "replacement_pending",
                    "rejected",
                    "completed",
                    "refunded",
                  ] as const
                ).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOrderStatusFilter(st)}
                    className={`min-h-[34px] rounded-lg px-2.5 py-1 capitalize transition ${
                      orderStatusFilter === st
                        ? "bg-[#00C853] text-black font-bold"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {st === "all" ? "All" : st.replace(/_/g, " ")}
                  </button>
                ))}
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Order No.</th>
                      <th className="py-2 pr-3 font-semibold">Order &amp; Parties</th>
                      <th className="py-2 pr-3 font-semibold">Method</th>
                      <th className="py-2 pr-3 font-semibold">Amounts</th>
                      <th className="py-2 pr-3 font-semibold">Timer / Timestamp</th>
                      <th className="py-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {masterFilteredOrders.map((order) => (
                      <tr key={order.id}>
                        <td className="py-2.5 pr-3 font-mono text-slate-700">
                          <span className="block font-bold">
                            {formatOrderNumber(order.short_code)}
                          </span>
                          {order.payment_reference && (
                            <span className="block text-[10px] text-slate-400">
                              Ref: {order.payment_reference}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-start gap-2.5">
                            {order.item_images && order.item_images.length > 0 ? (
                              <a
                                href={order.item_images[0]}
                                target="_blank"
                                rel="noreferrer"
                                title={`${order.item_images.length} photo(s)`}
                                className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={order.item_images[0]}
                                  alt={order.item_name}
                                  className="h-full w-full object-cover"
                                />
                              </a>
                            ) : (
                              <span
                                title="No photo attached"
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-600"
                              >
                                <ImageOff className="h-4 w-4" />
                              </span>
                            )}
                            <div>
                              <span className="block font-semibold text-slate-900">
                                {order.item_name}
                              </span>
                              {sellerBusinessMap[order.seller_id]?.business_name && (
                                <span className="block text-[10px] font-semibold text-teal-600">
                                  {sellerBusinessMap[order.seller_id].business_name}
                                  {sellerBusinessMap[order.seller_id].business_category
                                    ? ` · ${sellerBusinessMap[order.seller_id].business_category}`
                                    : ""}
                                </span>
                              )}
                              <span className="block text-[10px] text-slate-500">
                                {order.buyer_phone ? `+${order.buyer_phone}` : "No phone"}
                                {order.buyer_email ? ` · ${order.buyer_email}` : ""}
                                {(order.buyer_phone || order.buyer_email) && (
                                  <span
                                    className={`ml-1 rounded px-1 py-0.5 font-semibold ${
                                      order.buyer_id
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-slate-100 text-slate-600"
                                    }`}
                                  >
                                    {order.buyer_id ? "Registered" : "Guest"}
                                  </span>
                                )}
                              </span>
                              {order.rider_phone && (
                                <span className="block text-[10px] text-slate-400">
                                  Delivery: +{order.rider_phone}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-[11px] font-semibold uppercase text-slate-600">
                          {order.payment_method ?? "mpesa"}
                          {order.payment_currency &&
                            order.payment_currency !== "KES" && (
                              <span className="ml-1 rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] text-slate-700">
                                {order.payment_currency}
                              </span>
                            )}
                        </td>
                        <td className="py-2.5 pr-3 text-[11px] text-slate-700">
                          <span className="block font-bold text-slate-900">
                            Item {formatKes(order.item_price)} + Del{" "}
                            {formatKes(order.delivery_fee)}
                          </span>
                          <span className="block text-[10px] text-emerald-700">
                            0.8%: {formatKes(order.platform_fee)} · GW:{" "}
                            {formatKes(order.gateway_fee)}
                          </span>
                          {order.payment_currency &&
                            order.payment_currency !== "KES" &&
                            order.payment_amount != null && (
                              <span className="block text-[10px] font-medium text-indigo-700">
                                Charged:{" "}
                                {formatCurrencyAmount(
                                  Number(order.payment_amount),
                                  order.payment_currency
                                )}
                              </span>
                            )}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[11px]">
                          {order.status === "dispatched" ? (
                            <span className="font-bold text-sky-700">
                              {formatDeliveryDuration(
                                order.delivery_window_hours
                              )}
                              :{" "}
                              {nowMs !== null
                                ? formatCountdown(
                                    new Date(
                                      order.dispatched_at ?? order.updated_at
                                    ).getTime() +
                                      clampDeliveryWindowHours(
                                        order.delivery_window_hours
                                      ) *
                                        60 *
                                        60 *
                                        1000,
                                    nowMs
                                  )
                                : "--h --m --s"}
                            </span>
                          ) : order.status === "not_received" ? (
                            <span className="font-bold text-orange-700">
                              {getGracePeriodHours(order.delivery_window_hours)}
                              h:{" "}
                              {nowMs !== null
                                ? formatCountdown(
                                    order.grace_expires_at
                                      ? new Date(order.grace_expires_at).getTime()
                                      : new Date(order.updated_at).getTime() +
                                          getGracePeriodHours(
                                            order.delivery_window_hours
                                          ) *
                                            60 *
                                            60 *
                                            1000,
                                    nowMs
                                  )
                                : "--h --m --s"}
                            </span>
                          ) : order.completed_at ? (
                            <span className="text-emerald-700">
                              Done: {formatTimestamp(order.completed_at)}
                            </span>
                          ) : (
                            <span className="text-slate-400">
                              {formatTimestamp(order.updated_at)}
                            </span>
                          )}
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

            {/* Recent Seller Withdrawals & Buyer Original-Method Refunds */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900">
                Recent Withdrawals &amp; Refunds ({initialPayoutLedger.length})
              </h2>
              {initialPayoutLedger.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No seller withdrawals or buyer refunds recorded yet.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Type</th>
                        <th className="py-2 pr-3 font-semibold">Order</th>
                        <th className="py-2 pr-3 font-semibold">Channel</th>
                        <th className="py-2 pr-3 font-semibold">Destination</th>
                        <th className="py-2 pr-3 font-semibold">Amount</th>
                        <th className="py-2 font-semibold">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {initialPayoutLedger.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-2.5 pr-3 font-mono text-[11px] font-semibold text-slate-700">
                            {tx.type}
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-slate-600">
                            {tx.orders?.short_code
                              ? formatOrderNumber(tx.orders.short_code)
                              : "Wallet"}
                          </td>
                          <td className="py-2.5 pr-3 text-[11px] font-semibold uppercase text-slate-600">
                            {tx.payout_channel ?? "—"}
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-600">
                            {tx.payout_destination ?? "—"}
                          </td>
                          <td className="py-2.5 pr-3 font-bold text-slate-900">
                            {formatKes(tx.amount)}
                          </td>
                          <td className="py-2.5 text-slate-400">
                            {formatTimestamp(tx.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {tab === "disputes" && (
          <section className="space-y-4">
            {flaggedOrders.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                <h2 className="mt-2 text-base font-bold text-slate-900">
                  No Not-Delivered or Rejected Orders
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Doorstep rejections automatically refund{" "}
                  <code className="font-mono">item_price</code> to the
                  buyer&apos;s original payment method and compensate{" "}
                  <code className="font-mono">delivery_fee</code> to the seller.
                  Orders reported as not delivered auto-refund{" "}
                  <code className="font-mono">item_price + delivery_fee</code>{" "}
                  after the tiered grace period (2h, 6h, 12h, or 24h).
                </p>
              </div>
            ) : (
              flaggedOrders.map((order) => {
                const orderEvents = eventsByOrder.get(order.id) ?? [];
                const firstImage = order.item_images?.[0];
                const rejectionEvent = orderEvents.find(
                  (e) =>
                    e.event_type === "seller_notified_rejected" ||
                    e.event_type === "refund_to_original_method"
                );
                const resolutionPref =
                  (rejectionEvent?.metadata?.resolution_preference as
                    | string
                    | undefined) ?? null;

                return (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-700">
                            {formatOrderNumber(order.short_code)}
                          </span>
                          <StatusBadge status={order.status} />
                          {resolutionPref === "request_replacement" && (
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                              Replacement Requested
                            </span>
                          )}
                          {resolutionPref === "refund_only" && (
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                              Refund Only
                            </span>
                          )}
                          {order.payment_reference && (
                            <span className="font-mono text-[10px] text-slate-400">
                              Ref: {order.payment_reference}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 text-base font-bold text-slate-900">
                          {order.item_name}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Order Price: {formatKes(order.item_price)} &middot;
                          Delivery Fee: {formatKes(order.delivery_fee)} &middot;
                          Protection Fee: {formatKes(order.platform_fee)}
                        </p>
                        {order.grace_expires_at &&
                          order.status === "not_received" && (
                            <p className="mt-1 text-xs font-semibold text-amber-700">
                              {getGracePeriodHours(order.delivery_window_hours)}h
                              Grace Expires:{" "}
                              {formatTimestamp(order.grace_expires_at)}
                            </p>
                          )}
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
                          <div>Delivery Contact: +{order.rider_phone}</div>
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
                                    {formatTimestamp(ev.created_at)}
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
      </main>
    </div>
  );
}
