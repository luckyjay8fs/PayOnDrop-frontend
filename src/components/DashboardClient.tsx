"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  ExternalLink,
  LogOut,
  Package,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { formatKes } from "@/lib/escrow";
import { createClient } from "@/lib/supabase/client";
import type { Order, OrderStatus } from "@/lib/types";
import { CreateEscrowForm } from "./CreateEscrowForm";
import { DispatchRiderModal } from "./DispatchRiderModal";
import { StatusBadge } from "./StatusBadge";

interface DashboardClientProps {
  userId: string;
  userEmail: string;
  initialOrders: Order[];
}

type FilterTab = "all" | "active" | "completed";

export function DashboardClient({
  userId,
  userEmail,
  initialOrders,
}: DashboardClientProps) {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [filter, setFilter] = useState<FilterTab>("active");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [dispatchingOrder, setDispatchingOrder] = useState<Order | null>(null);
  const [realtimeLive, setRealtimeLive] = useState(false);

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
      .subscribe((status) => {
        setRealtimeLive(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const filteredOrders = useMemo(() => {
    if (filter === "active") {
      return orders.filter((o) => o.status !== "completed");
    }
    if (filter === "completed") {
      return orders.filter((o) => o.status === "completed");
    }
    return orders;
  }, [orders, filter]);

  const stats = useMemo(() => {
    const heldTotal = orders
      .filter((o) => o.status === "paid_held" || o.status === "dispatched")
      .reduce(
        (sum, o) =>
          sum +
          Math.max(
            0,
            Number(o.item_price) +
              Number(o.delivery_fee) -
              Number(o.platform_fee)
          ),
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
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <ShieldCheck className="h-5 w-5" />
            </span>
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
        />

        {/* Orders List */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Your Orders</h2>
            <div className="flex rounded-xl bg-slate-200/70 p-1 text-xs font-semibold">
              {(["active", "all", "completed"] as FilterTab[]).map((tab) => (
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
                      <div className="flex items-center gap-2">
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
                        Buyer Total
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatKes(
                          Number(order.item_price) +
                            Number(order.delivery_fee) +
                            Number(order.gateway_fee)
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">
                        Platform Fee
                      </span>
                      <span className="font-semibold text-slate-700">
                        {formatKes(order.platform_fee)}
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
                              Number(order.delivery_fee) -
                              Number(order.platform_fee)
                          )
                        )}
                      </span>
                    </div>
                  </div>

                  {(order.buyer_phone || order.rider_phone) && (
                    <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-slate-600">
                      {order.buyer_phone && (
                        <span>
                          Buyer:{" "}
                          <strong className="font-mono text-slate-800">
                            {order.buyer_phone}
                          </strong>
                        </span>
                      )}
                      {order.rider_phone && (
                        <span>
                          Rider:{" "}
                          <strong className="font-mono text-slate-800">
                            {order.rider_phone}
                          </strong>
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
                        Dispatch Rider
                      </button>
                    )}
                  </div>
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
    </div>
  );
}
