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
  ShoppingBag,
  Store,
  Truck,
  Wallet,
} from "lucide-react";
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
  OrderStatus,
  SellerBusinessSummary,
  WalletTransaction,
} from "@/lib/types";
import { BusinessProfileCard } from "./BusinessProfileCard";
import { CreateEscrowForm } from "./CreateEscrowForm";
import { DispatchRiderModal } from "./DispatchRiderModal";
import { PayOnDropMark } from "./PayOnDropLogo";
import { AirtelMoneyIcon, CardsIcon, MpesaIcon } from "./PaymentMethods";
import { ShareOrderActions } from "./ShareOrderActions";
import { StatusBadge } from "./StatusBadge";
import { ThemeToggle } from "./ThemeToggle";
import { WithdrawModal } from "./WithdrawModal";

interface DashboardClientProps {
  userId: string;
  userEmail: string;
  initialOrders: Order[];
  initialBuyerOrders?: Order[];
  initialBusiness?: SellerBusinessSummary;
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

type FilterTab =
  | "all"
  | "paid_held"
  | "dispatched"
  | "not_received"
  | "completed"
  | "rejected";

export function DashboardClient({
  userId,
  userEmail,
  initialOrders,
  initialBuyerOrders = [],
  initialBusiness = {},
  initialWalletBalance,
  defaultMpesaPhone,
  initialWalletTransactions,
}: DashboardClientProps) {
  const router = useRouter();
  const [dashboardMode, setDashboardMode] = useState<"selling" | "buying">(
    "selling"
  );
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [buyerOrders, setBuyerOrders] = useState<Order[]>(initialBuyerOrders);
  const [walletBalance, setWalletBalance] = useState<number>(initialWalletBalance);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>(
    initialWalletTransactions
  );
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawNotice, setWithdrawNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterTab>("all");
  const [buyerFilter, setBuyerFilter] = useState<
    "all" | "ordered" | "dispatched" | "completed" | "rejected"
  >("all");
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
          event: "*",
          schema: "public",
          table: "orders",
          filter: `buyer_id=eq.${userId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const incoming = payload.new as Order;
            setBuyerOrders((prev) => {
              if (prev.some((o) => o.id === incoming.id)) return prev;
              return [incoming, ...prev];
            });
          } else if (payload.eventType === "UPDATE") {
            const updated = payload.new as Order;
            setBuyerOrders((prev) =>
              prev.map((o) => (o.id === updated.id ? updated : o))
            );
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
    if (filter === "paid_held") {
      return orders.filter((o) => o.status === "paid_held");
    }
    if (filter === "dispatched") {
      return orders.filter((o) => o.status === "dispatched");
    }
    if (filter === "not_received") {
      return orders.filter((o) => o.status === "not_received");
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

  const buyerStats = useMemo(() => {
    const orderedCount = buyerOrders.filter(
      (o) =>
        o.status === "paid_held" ||
        o.status === "replacement_pending" ||
        o.status === "link_sent" ||
        o.status === "requested"
    ).length;
    const dispatchedCount = buyerOrders.filter(
      (o) => o.status === "dispatched" || o.status === "not_received"
    ).length;
    const completedCount = buyerOrders.filter(
      (o) => o.status === "completed"
    ).length;
    const rejectedCount = buyerOrders.filter(
      (o) => o.status === "rejected" || o.status === "refunded"
    ).length;
    return { orderedCount, dispatchedCount, completedCount, rejectedCount };
  }, [buyerOrders]);

  const filteredBuyerOrders = useMemo(() => {
    if (buyerFilter === "ordered") {
      return buyerOrders.filter(
        (o) =>
          o.status === "paid_held" ||
          o.status === "replacement_pending" ||
          o.status === "link_sent" ||
          o.status === "requested"
      );
    }
    if (buyerFilter === "dispatched") {
      return buyerOrders.filter(
        (o) => o.status === "dispatched" || o.status === "not_received"
      );
    }
    if (buyerFilter === "completed") {
      return buyerOrders.filter((o) => o.status === "completed");
    }
    if (buyerFilter === "rejected") {
      return buyerOrders.filter(
        (o) => o.status === "rejected" || o.status === "refunded"
      );
    }
    return buyerOrders;
  }, [buyerOrders, buyerFilter]);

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
    <div className="min-h-dvh bg-black text-white pb-14">
      <header className="sticky top-0 z-20 border-b border-neutral-900 bg-black/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <PayOnDropMark className="h-9 w-9" />
            <div>
              <span className="block text-sm font-extrabold leading-none">
                <span className="text-white">Pay</span>
                <span className="text-[#00C853]">OnDrop</span>
              </span>
              <span className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    realtimeLive ? "bg-[#00C853]" : "bg-slate-600"
                  }`}
                />
                {realtimeLive ? "Live updates" : "Connecting..."}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <span className="hidden max-w-[160px] truncate text-xs text-slate-400 sm:inline">
              {userEmail}
            </span>
            <ThemeToggle />
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-800 bg-[#090D16] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-neutral-700 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 pt-5">
        {/* Separated Selling vs. Buying Dashboard Switcher */}
        <div
          role="tablist"
          aria-label="Switch dashboard mode"
          className="grid grid-cols-2 gap-1.5 rounded-2xl border border-teal-950/60 bg-[#090D16] p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={dashboardMode === "selling"}
            onClick={() => setDashboardMode("selling")}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
              dashboardMode === "selling"
                ? "bg-[#00C853] text-black shadow-[0_0_16px_rgba(0,200,83,0.25)]"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Store className="h-4 w-4" />
            <span>Selling Dashboard ({orders.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={dashboardMode === "buying"}
            onClick={() => setDashboardMode("buying")}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
              dashboardMode === "buying"
                ? "bg-[#14B8A6] text-black shadow-[0_0_16px_rgba(20,184,166,0.25)]"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Buying Dashboard ({buyerOrders.length})</span>
          </button>
        </div>

        {dashboardMode === "buying" ? (
          <div className="space-y-4">
            {/* Buying Summary Stats */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-neutral-900 bg-[#090D16] p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Ordered / Held
                </p>
                <p className="mt-1 font-mono text-xl font-extrabold text-[#FFB300]">
                  {buyerStats.orderedCount}
                </p>
              </div>
              <div className="rounded-2xl border border-neutral-900 bg-[#090D16] p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Dispatched
                </p>
                <p className="mt-1 font-mono text-xl font-extrabold text-[#14B8A6]">
                  {buyerStats.dispatchedCount}
                </p>
              </div>
              <div className="rounded-2xl border border-neutral-900 bg-[#090D16] p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Completed Delivered
                </p>
                <p className="mt-1 font-mono text-xl font-extrabold text-[#00C853]">
                  {buyerStats.completedCount}
                </p>
              </div>
              <div className="rounded-2xl border border-neutral-900 bg-[#090D16] p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Rejected / Refunded
                </p>
                <p className="mt-1 font-mono text-xl font-extrabold text-[#FF3B30]">
                  {buyerStats.rejectedCount}
                </p>
              </div>
            </div>

            {/* Buying Orders Header + Filters */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base font-bold text-white">
                Your Purchased Orders
              </h2>
              <div className="flex flex-wrap gap-1 rounded-xl border border-neutral-900 bg-[#090D16] p-1 text-[11px] font-semibold">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "ordered", label: "Ordered" },
                    { id: "dispatched", label: "Dispatched" },
                    { id: "completed", label: "Completed" },
                    { id: "rejected", label: "Rejected" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setBuyerFilter(tab.id)}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      buyerFilter === tab.id
                        ? "bg-[#14B8A6] text-black font-bold"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredBuyerOrders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-neutral-800 bg-[#090D16] p-8 text-center">
                <ShoppingBag className="mx-auto h-8 w-8 text-slate-600" />
                <p className="mt-2 text-sm font-semibold text-slate-200">
                  No {buyerFilter === "all" ? "" : buyerFilter} purchases yet
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Orders you pay for while signed in with{" "}
                  <span className="font-mono text-slate-200">{userEmail}</span>{" "}
                  will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredBuyerOrders.map((order) => {
                  const totalPaid =
                    Number(order.item_price) +
                    Number(order.delivery_fee) +
                    Number(order.gateway_fee) +
                    Number(order.platform_fee);
                  return (
                    <article
                      key={order.id}
                      className="rounded-2xl border border-teal-950/60 bg-[#090D16] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md border border-neutral-800 bg-black px-2 py-0.5 font-mono text-xs font-bold text-white">
                              {formatOrderNumber(order.short_code)}
                            </span>
                            <span className="text-xs text-slate-400">
                              {formatTimestamp(order.created_at)}
                            </span>
                          </div>
                          <h3 className="mt-1 text-sm font-bold text-white">
                            {order.item_name}
                          </h3>
                        </div>
                        <StatusBadge status={order.status as OrderStatus} />
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-neutral-900 bg-black/70 p-2.5 text-xs">
                        <div>
                          <span className="block text-[10px] text-slate-400">
                            Item Price
                          </span>
                          <span className="font-mono font-bold text-white">
                            {formatKes(order.item_price)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-slate-400">
                            Delivery Fee
                          </span>
                          <span className="font-mono font-semibold text-slate-200">
                            {formatKes(order.delivery_fee)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-slate-400">
                            Total Paid
                          </span>
                          <span className="font-mono font-bold text-[#14B8A6]">
                            {formatKes(totalPaid)}
                          </span>
                        </div>
                      </div>

                      {order.status === "dispatched" && (
                        <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[#14B8A6]/35 bg-[#14B8A6]/10 px-3 py-2 text-xs text-[#14B8A6]">
                          <span className="flex items-center gap-1.5 font-semibold">
                            <Clock className="h-3.5 w-3.5" />
                            {formatDeliveryDuration(
                              order.delivery_window_hours
                            )}{" "}
                            Delivery Window
                          </span>
                          <span className="font-mono font-bold text-white">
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
                        </div>
                      )}

                      {order.status === "not_received" && (
                        <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[#FFB300]/40 bg-[#FFB300]/10 px-3 py-2 text-xs text-[#FFB300]">
                          <span className="flex items-center gap-1.5 font-bold">
                            <Clock className="h-3.5 w-3.5" />
                            {getGracePeriodHours(order.delivery_window_hours)}h
                            Grace Period Active
                          </span>
                          <span className="font-mono font-extrabold text-white">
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
                        </div>
                      )}

                      {order.status === "completed" && order.completed_at && (
                        <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[#00C853]/35 bg-[#00C853]/10 px-3 py-2 text-xs text-[#00C853]">
                          <span className="font-semibold">
                            Delivered &amp; Confirmed
                          </span>
                          <span className="font-mono text-[11px]">
                            {formatTimestamp(order.completed_at)}
                          </span>
                        </div>
                      )}

                      {(order.status === "rejected" ||
                        order.status === "refunded") && (
                        <div className="mt-2.5 rounded-xl border border-[#FF3B30]/40 bg-[#FF3B30]/10 px-3 py-2 text-xs text-[#FF3B30]">
                          <span className="font-semibold">
                            {order.status === "refunded"
                              ? "Refunded to Original Method"
                              : "Rejected on Delivery"}
                          </span>
                          {order.rejection_reason && (
                            <p className="mt-1 text-[11px] text-rose-200">
                              Reason: {order.rejection_reason}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="mt-3">
                        <Link
                          href={`/p/${order.short_code}`}
                          className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-neutral-800 bg-black px-3 py-2 text-xs font-bold text-white transition hover:border-[#14B8A6] hover:text-[#14B8A6]"
                        >
                          Open Order / Inspect / Actions
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <>
        {/* Available Wallet Balance Hero Card (Emerald -> Teal gradient border) */}
        <section className="rounded-2xl bg-gradient-to-br from-[#00C853] to-[#0D9488] p-[1px] shadow-[0_0_28px_rgba(0,200,83,0.12)]">
          <div className="rounded-[15px] bg-[#090D16] p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#00C853]">
                  <Wallet className="h-4 w-4" />
                  <span>Available Wallet Balance</span>
                </div>
                <p className="mt-1.5 font-mono text-3xl font-extrabold tracking-tight text-white">
                  {formatKes(walletBalance)}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Includes completed payouts, delivery fees, and buyer refunds.
                  Minimum withdrawal KES 100 (KES 50 Kopo Kopo fee).
                </p>
              </div>

              <div className="flex w-full gap-2 sm:w-auto">
                <button
                  type="button"
                  disabled={walletBalance < 100}
                  onClick={() => setWithdrawModalOpen(true)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#00C853] px-4 py-2.5 text-sm font-bold text-black shadow-xs transition hover:bg-[#10B981] disabled:cursor-not-allowed disabled:bg-neutral-800 disabled:text-slate-500 sm:flex-initial"
                >
                  <ArrowUpRight className="h-4 w-4" />
                  Withdraw
                </button>
                <button
                  type="button"
                  onClick={() =>
                    document
                      .getElementById("create-escrow-form")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-teal-800/70 bg-black px-3.5 py-2.5 text-sm font-bold text-[#14B8A6] transition hover:border-[#00C853] hover:text-[#00C853] sm:flex-initial"
                >
                  + Create Link
                </button>
              </div>
            </div>

            {withdrawNotice && (
              <div className="mt-3 rounded-xl border border-[#00C853]/30 bg-[#00C853]/10 px-3 py-2 text-xs font-medium text-[#00C853]">
                {withdrawNotice}
              </div>
            )}

            <div className="mt-4 border-t border-neutral-800/80 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {walletFlags.isRefundOnly
                    ? "Refund withdrawal method (original payment mode)"
                    : "Withdrawal options"}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-black px-2 py-1 text-[11px] font-semibold text-slate-200">
                    <MpesaIcon />
                    <span>M-Pesa</span>
                  </span>
                  {!walletFlags.isRefundOnly && (
                    <>
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-black px-2 py-1 text-[11px] font-semibold text-slate-200">
                        <AirtelMoneyIcon />
                        <span>Airtel Money</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-black px-2 py-1 text-[11px] font-semibold text-slate-200">
                        <CardsIcon />
                        <span>Card / Bank</span>
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Recent Wallet Transactions */}
        <section className="rounded-2xl border border-neutral-900 bg-[#090D16] p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">
              Recent Wallet Transactions
            </h2>
            <span className="text-[11px] text-slate-400">
              Latest {walletTransactions.length}
            </span>
          </div>

          {walletTransactions.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">
              No wallet transactions yet. Completed payouts and refunds will
              appear here.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-neutral-800/80">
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
                            ? "bg-[#FF3B30]/15 text-[#FF3B30]"
                            : "bg-[#00C853]/15 text-[#00C853]"
                        }`}
                      >
                        {isDebit ? (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div>
                        <p className="font-semibold text-slate-200">
                          {WALLET_TX_LABELS[tx.type] ?? tx.type}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatTimestamp(tx.created_at)} ·{" "}
                          <span className="capitalize">{tx.status}</span>
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-mono font-bold ${
                        isDebit ? "text-[#FF3B30]" : "text-[#00C853]"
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
          <div className="rounded-2xl border border-neutral-900 bg-[#090D16] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              In Escrow / Transit
            </p>
            <p className="mt-1 font-mono text-xl font-extrabold text-white">
              {formatKes(stats.heldTotal)}
            </p>
          </div>
          <div className="rounded-2xl border border-neutral-900 bg-[#090D16] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Active Orders
            </p>
            <p className="mt-1 font-mono text-xl font-extrabold text-[#00C853]">
              {stats.activeCount}
            </p>
          </div>
        </div>

        {/* Optional Business / Storefront Showcase */}
        <BusinessProfileCard userId={userId} initialBusiness={initialBusiness} />

        {/* Create Escrow Link Form */}
        <CreateEscrowForm
          sellerId={userId}
          onOrderCreated={handleOrderCreated}
          prefillOrder={replacementOrder}
          onClearPrefill={() => setReplacementOrder(null)}
        />

        {/* Orders List */}
        <section className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-bold text-white">Your Orders</h2>
            <div className="flex flex-wrap gap-1 rounded-xl border border-neutral-900 bg-[#090D16] p-1 text-[11px] font-semibold">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "paid_held", label: "Paid Held" },
                  { id: "dispatched", label: "Dispatched" },
                  { id: "not_received", label: "Not Received" },
                  { id: "completed", label: "Completed" },
                  { id: "rejected", label: "Rejected" },
                ] as { id: FilterTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    filter === tab.id
                      ? "bg-[#00C853] text-black font-bold"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-800 bg-[#090D16] p-8 text-center">
              <Package className="mx-auto h-8 w-8 text-slate-600" />
              <p className="mt-2 text-sm font-semibold text-slate-200">
                No {filter === "all" ? "" : filter.replace(/_/g, " ")} orders yet
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Create a payment link above and paste it into your buyer&apos;s
                DM.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => (
                <article
                  key={order.id}
                  className="rounded-2xl border border-teal-950/60 bg-[#090D16] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-neutral-800 bg-black px-2 py-0.5 font-mono text-xs font-bold text-white">
                          {formatOrderNumber(order.short_code)}
                        </span>
                        <span className="font-mono text-xs font-semibold text-[#00C853]">
                          p/{order.short_code}
                        </span>
                        <span className="text-xs text-slate-600">&middot;</span>
                        <span className="text-xs text-slate-400">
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
                      <h3 className="mt-1 text-sm font-bold text-white">
                        {order.item_name}
                      </h3>
                    </div>

                    <StatusBadge status={order.status as OrderStatus} />
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-neutral-900 bg-black/70 p-2.5 text-xs">
                    <div>
                      <span className="block text-[10px] text-slate-400">
                        Item Price
                      </span>
                      <span className="font-mono font-bold text-white">
                        {formatKes(order.item_price)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-400">
                        Delivery Fee
                      </span>
                      <span className="font-mono font-semibold text-slate-200">
                        {formatKes(order.delivery_fee)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-400">
                        Your Payout
                      </span>
                      <span className="font-mono font-bold text-[#00C853]">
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
                      <span className="block text-[10px] text-slate-400">
                        0.8% Protection
                      </span>
                      <span className="font-mono font-medium text-slate-300">
                        {formatKes(order.platform_fee)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-400">
                        Gateway Fee
                      </span>
                      <span className="font-mono font-medium text-slate-300">
                        {formatKes(order.gateway_fee)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-400">
                        Buyer Total
                      </span>
                      <span className="font-mono font-bold text-white">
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
                    <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[#14B8A6]/35 bg-[#14B8A6]/10 px-3 py-2 text-xs text-[#14B8A6]">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <Clock className="h-3.5 w-3.5" />
                        {formatDeliveryDuration(order.delivery_window_hours)}{" "}
                        Delivery Window
                      </span>
                      <span className="font-mono font-bold text-white">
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
                    </div>
                  )}

                  {order.status === "not_received" && (
                    <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[#FFB300]/40 bg-[#FFB300]/10 px-3 py-2 text-xs text-[#FFB300]">
                      <span className="flex items-center gap-1.5 font-bold">
                        <Clock className="h-3.5 w-3.5" />
                        {getGracePeriodHours(order.delivery_window_hours)}h
                        Grace Period (Order Not Delivered)
                      </span>
                      <span className="font-mono font-extrabold text-white">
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
                    </div>
                  )}

                  {(order.status === "rejected" ||
                    order.status === "replacement_pending") && (
                    <div className="mt-2.5 rounded-xl border border-[#FF3B30]/40 bg-[#FF3B30]/10 px-3 py-2 text-xs text-[#FF3B30]">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                        <span>
                          {order.status === "replacement_pending"
                            ? "Replacement Requested"
                            : "Rejected on Delivery"}
                        </span>
                        <span className="text-[11px] font-normal text-rose-300">
                          {formatTimestamp(order.updated_at)}
                        </span>
                      </div>
                      {order.rejection_reason && (
                        <p className="mt-1 text-[11px] text-rose-200">
                          Reason: {order.rejection_reason}
                        </p>
                      )}
                    </div>
                  )}

                  {order.status === "completed" && order.completed_at && (
                    <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[#00C853]/35 bg-[#00C853]/10 px-3 py-2 text-xs text-[#00C853]">
                      <span className="font-semibold">
                        Delivered &amp; Released
                      </span>
                      <span className="font-mono text-[11px]">
                        {formatTimestamp(order.completed_at)}
                      </span>
                    </div>
                  )}

                  {order.status === "refunded" && (
                    <div className="mt-2.5 flex items-center justify-between rounded-xl border border-teal-800/60 bg-teal-950/40 px-3 py-2 text-xs text-teal-300">
                      <span className="font-semibold">
                        Auto-Refunded to Buyer
                      </span>
                      <span className="font-mono text-[11px]">
                        {formatTimestamp(order.updated_at)}
                      </span>
                    </div>
                  )}

                  {(order.buyer_phone ||
                    order.buyer_email ||
                    order.rider_phone ||
                    order.payment_reference) && (
                    <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                      {order.buyer_phone && (
                        <span>
                          Buyer:{" "}
                          <strong className="font-mono text-slate-200">
                            {order.buyer_phone}
                          </strong>
                        </span>
                      )}
                      {order.buyer_email && (
                        <span>
                          Email:{" "}
                          <strong className="font-mono text-slate-200">
                            {order.buyer_email}
                          </strong>
                        </span>
                      )}
                      {order.rider_phone && (
                        <span>
                          Courier / Delivery Contact:{" "}
                          <strong className="font-mono text-slate-200">
                            {order.rider_phone}
                          </strong>
                        </span>
                      )}
                      {order.payment_reference && (
                        <span>
                          Payment Ref:{" "}
                          <strong className="font-mono text-slate-200">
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
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-neutral-800 bg-black px-3 py-2 text-xs font-semibold text-slate-200 hover:border-neutral-700 hover:text-white"
                    >
                      {copiedId === order.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#00C853]" />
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
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-neutral-800 bg-black px-3 py-2 text-xs font-semibold text-slate-200 hover:border-neutral-700 hover:text-white"
                    >
                      Open
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>

                    {order.status === "paid_held" && (
                      <button
                        type="button"
                        onClick={() => setDispatchingOrder(order)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FFB300] px-3 py-2 text-xs font-bold text-black shadow-xs hover:bg-amber-400"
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
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#14B8A6] px-3 py-2 text-xs font-bold text-black shadow-xs hover:bg-teal-400"
                      >
                        Create Replacement Link
                      </button>
                    )}
                  </div>

                  {(order.status === "link_sent" ||
                    order.status === "requested" ||
                    order.status === "replacement_pending") && (
                    <div className="mt-2 border-t border-neutral-800/80">
                      <ShareOrderActions order={order} compact />
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
          </>
        )}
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
