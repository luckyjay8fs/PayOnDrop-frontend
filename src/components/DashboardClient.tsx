"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  ExternalLink,
  LogOut,
  Package,
  ShieldCheck,
  Truck,
  Wallet,
} from "lucide-react";
import {
  formatCountdown,
  formatKes,
  formatOrderNumber,
  formatTimestamp,
} from "@/lib/escrow";
import { createClient } from "@/lib/supabase/client";
import type { Order, OrderStatus, WalletTransaction } from "@/lib/types";
import { CreateEscrowForm } from "./CreateEscrowForm";
import { DispatchRiderModal } from "./DispatchRiderModal";
import { PayOnDropMark } from "./PayOnDropLogo";
import { AirtelMoneyIcon, CardsIcon, MpesaIcon } from "./PaymentMethods";
import { ShareOrderActions } from "./ShareOrderActions";
import { StatusBadge } from "./StatusBadge";
import { WithdrawModal } from "./WithdrawModal";

interface DashboardClientProps {
  userId: string;
  userEmail: string;
  initialOrders: Order[];
  initialWalletBalance: number;
  defaultMpesaPhone: string;
  initialWalletTransactions: WalletTransaction[];
}

const WALLET_TX_LABELS: Record<WalletTransaction["type"], string> = {
  escrow_release: "Escrow Release",
  delivery_compensation: "Delivery Compensation",
  refund: "Escrow Refund",
  refund_to_original_method: "Refund to Original Method",
  withdrawal: "M-Pesa Withdrawal",
  platform_fee: "Platform Fee",
  admin_sweep: "Admin Sweep",
};

type FilterTab = "active" | "dispatched" | "rejected" | "completed" | "all";

export function DashboardClient({
  userId,
  userEmail,
  initialOrders,
  initialWalletBalance,
  defaultMpesaPhone,
  initialWalletTransactions,
}: DashboardClientProps) {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [walletBalance, setWalletBalance] = useState<number>(initialWalletBalance);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>(
    initialWalletTransactions
  );
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawNotice, setWithdrawNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterTab>("active");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [dispatchingOrder, setDispatchingOrder] = useState<Order | null>(null);
  const [replacementOrder, setReplacementOrder] = useState<Order | null>(null);
  const [realtimeLive, setRealtimeLive] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`seller-orders-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `seller_id=eq.${userId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const incoming = payload.new as Order;
            setOrders((prev) => {
              if (prev.some((o) => o.id === incoming.id)) return prev;
              return [incoming, ...prev];
            });
          } else if (payload.eventType === "UPDATE") {
            const updated = payload.new as Order;
            setOrders((prev) =>
              prev.map((o) => (o.id === updated.id ? updated : o))
            );
          } else if (payload.eventType === "DELETE") {
            const deletedId = (payload.old as { id: string }).id;
            setOrders((prev) => prev.filter((o) => o.id !== deletedId));
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
          filter: `id=eq.${userId}`,
        },
        (payload) => {
          const nextBalance = Number(
            (payload.new as { wallet_balance?: number | string }).wallet_balance
          );
          if (Number.isFinite(nextBalance)) {
            setWalletBalance(nextBalance);
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "wallet_transactions",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const incoming = payload.new as WalletTransaction;
          setWalletTransactions((prev) => {
            if (prev.some((t) => t.id === incoming.id)) return prev;
            return [incoming, ...prev].slice(0, 15);
          });
        }
      )
      .subscribe((status) => {
        setRealtimeLive(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const filteredOrders = useMemo(() => {
    if (filter === "active") {
      return orders.filter(
        (o) =>
          o.status !== "completed" &&
          o.status !== "rejected" &&
          o.status !== "refunded"
      );
    }
    if (filter === "dispatched") {
      return orders.filter(
        (o) => o.status === "dispatched" || o.status === "not_received"
      );
    }
    if (filter === "rejected") {
      return orders.filter(
        (o) =>
          o.status === "rejected" ||
          o.status === "replacement_pending" ||
          o.status === "refunded"
      );
    }
    if (filter === "completed") {
      return orders.filter((o) => o.status === "completed");
    }
    return orders;
  }, [orders, filter]);

  const walletFlags = useMemo(() => {
    const hasRefunds = walletTransactions.some((t) => t.type === "refund");
    const hasSellerEarnings = walletTransactions.some(
      (t) => t.type === "escrow_release" || t.type === "delivery_compensation"
    );
    return {
      hasRefunds,
      isRefundOnly: hasRefunds && !hasSellerEarnings,
    };
  }, [walletTransactions]);

  const stats = useMemo(() => {
    const heldTotal = orders
      .filter(
        (o) =>
          o.status === "paid_held" ||
          o.status === "dispatched" ||
          o.status === "not_received" ||
          o.status === "replacement_pending"
      )
      .reduce(
        (sum, o) =>
          sum + Math.max(0, Number(o.item_price) + Number(o.delivery_fee)),
        0
      );
    const activeCount = orders.filter((o) => o.status !== "completed").length;
    return { heldTotal, activeCount };
  }, [orders]);

  async function handleCopy(order: Order) {
    const url = `${window.location.origin}/p/${order.short_code}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(order.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  function handleOrderCreated(newOrder: Order) {
    setOrders((prev) => {
      if (prev.some((o) => o.id === newOrder.id)) return prev;
      return [newOrder, ...prev];
    });
  }

  function handleDispatched(updatedOrder: Order) {
    setOrders((prev) =>
      prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o))
    );
  }

  return (
    <div className="min-h-dvh bg-slate-50 pb-12">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <PayOnDropMark className="h-9 w-9" />
            <div>
              <span className="block text-sm font-bold leading-none text-slate-900">
                PayOnDrop
              </span>
              <span className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    realtimeLive ? "bg-emerald-500" : "bg-slate-300"
                  }`}
                />
                {realtimeLive ? "Live updates" : "Connecting..."}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <span className="hidden max-w-[160px] truncate text-xs text-slate-500 sm:inline">
              {userEmail}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 pt-5">
        {/* Available Wallet Balance */}
        <section className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                <Wallet className="h-4 w-4" />
                <span>Available Wallet Balance</span>
              </div>
              <p className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900">
                {formatKes(walletBalance)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Includes completed payouts, delivery fees, and buyer refunds.
                Minimum withdrawal KES 100 (KES 50 Kopo Kopo fee).
              </p>
            </div>

            <button
              type="button"
              disabled={walletBalance < 100}
              onClick={() => setWithdrawModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              <ArrowUpRight className="h-4 w-4" />
              Withdraw Funds
            </button>
          </div>

          {withdrawNotice && (
            <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              {withdrawNotice}
            </div>
          )}

          <div className="mt-4 border-t border-emerald-100 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {walletFlags.isRefundOnly
                  ? "Refund withdrawal method (original payment mode)"
                  : "Withdrawal options"}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800">
                  <MpesaIcon />
                  <span>M-Pesa</span>
                </span>
                {!walletFlags.isRefundOnly && (
                  <>
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800">
                      <AirtelMoneyIcon />
                      <span>Airtel Money</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800">
                      <CardsIcon />
                      <span>Card / Bank</span>
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Recent Wallet Transactions */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Recent Wallet Transactions
            </h2>
            <span className="text-[11px] text-slate-400">
              Latest {walletTransactions.length}
            </span>
          </div>

          {walletTransactions.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              No wallet transactions yet. Completed payouts and refunds will
              appear here.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {walletTransactions.map((tx) => {
                const isDebit = tx.type === "withdrawal";
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full ${
                          isDebit
                            ? "bg-rose-50 text-rose-600"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {isDebit ? (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div>
                        <p className="font-semibold text-slate-800">
                          {WALLET_TX_LABELS[tx.type] ?? tx.type}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatTimestamp(tx.created_at)} ·{" "}
                          <span className="capitalize">{tx.status}</span>
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-bold ${
                        isDebit ? "text-rose-600" : "text-emerald-700"
                      }`}
                    >
                      {isDebit ? "-" : "+"}
                      {formatKes(Number(tx.amount))}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              In Escrow / Transit
            </p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">
              {formatKes(stats.heldTotal)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Active Orders
            </p>
            <p className="mt-1 text-xl font-extrabold text-emerald-700">
              {stats.activeCount}
            </p>
          </div>
        </div>

        {/* Create Escrow Link Form */}
        <CreateEscrowForm
          sellerId={userId}
          onOrderCreated={handleOrderCreated}
          prefillOrder={replacementOrder}
          onClearPrefill={() => setReplacementOrder(null)}
        />

        {/* Orders List */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Your Orders</h2>
            <div className="flex flex-wrap rounded-xl bg-slate-200/70 p-1 text-xs font-semibold">
              {(
                [
                  "active",
                  "dispatched",
                  "rejected",
                  "completed",
                  "all",
                ] as FilterTab[]
              ).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-lg px-2.5 py-1 capitalize transition ${
                    filter === tab
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <Package className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                No {filter === "all" ? "" : filter} orders yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Create an escrow link above and paste it into your buyer&apos;s
                DM.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => (
                <article
                  key={order.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                          {formatOrderNumber(order.short_code)}
                        </span>
                        <span className="font-mono text-xs font-semibold text-emerald-700">
                          p/{order.short_code}
                        </span>
                        <span className="text-xs text-slate-400">&middot;</span>
                        <span className="text-xs text-slate-500">
                          {new Date(order.created_at).toLocaleDateString(
                            "en-KE",
                            {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            }
                          )}
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-bold text-slate-900">
                        {order.item_name}
                      </h3>
                    </div>

                    <StatusBadge status={order.status as OrderStatus} />
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                    <div>
                      <span className="block text-[10px] text-slate-500">
                        Item Price
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatKes(order.item_price)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">
                        Delivery Fee
                      </span>
                      <span className="font-semibold text-slate-800">
                        {formatKes(order.delivery_fee)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">
                        Your Payout
                      </span>
                      <span className="font-bold text-emerald-700">
                        {formatKes(
                          Math.max(
                            0,
                            Number(order.item_price) +
                              Number(order.delivery_fee)
                          )
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">
                        0.8% Protection
                      </span>
                      <span className="font-medium text-slate-700">
                        {formatKes(order.platform_fee)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">
                        Gateway Fee
                      </span>
                      <span className="font-medium text-slate-700">
                        {formatKes(order.gateway_fee)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">
                        Buyer Total
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatKes(
                          Number(order.item_price) +
                            Number(order.delivery_fee) +
                            Number(order.gateway_fee) +
                            Number(order.platform_fee)
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Live Timers & Outcome Tracking */}
                  {order.status === "dispatched" && (
                    <div className="mt-2.5 flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <Clock className="h-3.5 w-3.5 text-sky-700" />
                        48h Delivery Window
                      </span>
                      <span className="font-mono font-bold text-sky-950">
                        {nowMs !== null
                          ? formatCountdown(
                              new Date(
                                order.dispatched_at ?? order.updated_at
                              ).getTime() +
                                48 * 60 * 60 * 1000,
                              nowMs
                            )
                          : "--h --m --s"}
                      </span>
                    </div>
                  )}

                  {order.status === "not_received" && (
                    <div className="mt-2.5 flex items-center justify-between rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs text-orange-950">
                      <span className="flex items-center gap-1.5 font-bold">
                        <Clock className="h-3.5 w-3.5 text-orange-600" />
                        12h Grace Period (Order Not Delivered)
                      </span>
                      <span className="font-mono font-extrabold text-orange-800">
                        {nowMs !== null
                          ? formatCountdown(
                              order.grace_expires_at
                                ? new Date(order.grace_expires_at).getTime()
                                : new Date(order.updated_at).getTime() +
                                    12 * 60 * 60 * 1000,
                              nowMs
                            )
                          : "--h --m --s"}
                      </span>
                    </div>
                  )}

                  {(order.status === "rejected" ||
                    order.status === "replacement_pending") && (
                    <div className="mt-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                        <span>
                          {order.status === "replacement_pending"
                            ? "Replacement Requested"
                            : "Rejected on Delivery"}
                        </span>
                        <span className="text-[11px] font-normal text-rose-700">
                          {formatTimestamp(order.updated_at)}
                        </span>
                      </div>
                      {order.rejection_reason && (
                        <p className="mt-1 text-[11px] text-rose-800">
                          Reason: {order.rejection_reason}
                        </p>
                      )}
                    </div>
                  )}

                  {order.status === "completed" && order.completed_at && (
                    <div className="mt-2.5 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                      <span className="font-semibold">
                        Delivered &amp; Released
                      </span>
                      <span className="font-mono text-[11px] text-emerald-800">
                        {formatTimestamp(order.completed_at)}
                      </span>
                    </div>
                  )}

                  {order.status === "refunded" && (
                    <div className="mt-2.5 flex items-center justify-between rounded-xl border border-purple-200 bg-purple-50 px-3 py-2 text-xs text-purple-900">
                      <span className="font-semibold">
                        Auto-Refunded to Buyer
                      </span>
                      <span className="font-mono text-[11px] text-purple-800">
                        {formatTimestamp(order.updated_at)}
                      </span>
                    </div>
                  )}

                  {(order.buyer_phone ||
                    order.buyer_email ||
                    order.rider_phone ||
                    order.payment_reference) && (
                    <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                      {order.buyer_phone && (
                        <span>
                          Buyer:{" "}
                          <strong className="font-mono text-slate-800">
                            {order.buyer_phone}
                          </strong>
                        </span>
                      )}
                      {order.buyer_email && (
                        <span>
                          Email:{" "}
                          <strong className="font-mono text-slate-800">
                            {order.buyer_email}
                          </strong>
                        </span>
                      )}
                      {order.rider_phone && (
                        <span>
                          Delivery Contact:{" "}
                          <strong className="font-mono text-slate-800">
                            {order.rider_phone}
                          </strong>
                        </span>
                      )}
                      {order.payment_reference && (
                        <span>
                          Payment Ref:{" "}
                          <strong className="font-mono text-slate-800">
                            {order.payment_reference}
                          </strong>{" "}
                          ({(order.payment_method ?? "mpesa").toUpperCase()})
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(order)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {copiedId === order.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Link
                        </>
                      )}
                    </button>

                    <Link
                      href={`/p/${order.short_code}`}
                      target="_blank"
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Open
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>

                    {order.status === "paid_held" && (
                      <button
                        type="button"
                        onClick={() => setDispatchingOrder(order)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-amber-600"
                      >
                        <Truck className="h-3.5 w-3.5" />
                        Dispatch Order
                      </button>
                    )}

                    {order.status === "rejected" && (
                      <button
                        type="button"
                        onClick={() => {
                          setReplacementOrder(order);
                          document
                            .getElementById("create-escrow-form")
                            ?.scrollIntoView({ behavior: "smooth" });
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slate-800"
                      >
                        Create Replacement Link
                      </button>
                    )}
                  </div>

                  {(order.status === "link_sent" ||
                    order.status === "requested" ||
                    order.status === "replacement_pending") && (
                    <div className="mt-2 border-t border-slate-100">
                      <ShareOrderActions order={order} compact />
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <DispatchRiderModal
        order={dispatchingOrder}
        onClose={() => setDispatchingOrder(null)}
        onDispatched={handleDispatched}
      />

      <WithdrawModal
        open={withdrawModalOpen}
        walletBalance={walletBalance}
        defaultPhone={defaultMpesaPhone}
        hasRefunds={walletFlags.hasRefunds}
        isRefundOnly={walletFlags.isRefundOnly}
        onClose={() => setWithdrawModalOpen(false)}
        onSuccess={({
          newBalance,
          transaction,
          netSent,
          payoutChannel,
          payoutDestination,
        }) => {
          setWalletBalance(newBalance);
          setWalletTransactions((prev) => [transaction, ...prev].slice(0, 15));
          setWithdrawNotice(
            `Sent ${formatKes(netSent)} via ${payoutChannel} to ${payoutDestination} (KES 50 Kopo Kopo fee deducted).`
          );
        }}
      />
    </div>
  );
}
