"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertOctagon,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  HelpCircle,
  Loader2,
  Lock,
  Mail,
  MessageSquareLock,
  Phone,
  ShieldCheck,
  Smartphone,
  Truck,
} from "lucide-react";
import {
  calculateKopoKopoCollectionFee,
  clampDeliveryWindowHours,
  formatCountdown,
  formatDeliveryDuration,
  formatKes,
  formatOrderNumber,
  formatTimestamp,
  getGracePeriodHours,
  normalizeKenyanPhone,
} from "@/lib/escrow";
import {
  SUPPORTED_CARD_CURRENCIES,
  convertKesToCurrency,
  formatCurrencyAmount,
} from "@/lib/currency";
import { createClient } from "@/lib/supabase/client";
import type {
  Order,
  OrderStatus,
  PaymentMethod,
  SellerBusinessSummary,
} from "@/lib/types";
import { StatusBadge } from "./StatusBadge";
import { PayOnDropMark } from "./PayOnDropLogo";
import { ThemeToggle } from "./ThemeToggle";
import { CardsIcon, PaymentMethods } from "./PaymentMethods";

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: "link_sent", label: "Order" },
  { key: "paid_held", label: "Held" },
  { key: "dispatched", label: "On Way" },
  { key: "completed", label: "Released" },
];

const STEP_INDEX: Record<OrderStatus, number> = {
  requested: 0,
  link_sent: 0,
  paid_held: 1,
  dispatched: 2,
  completed: 3,
  rejected: 1,
  replacement_pending: 1,
  not_received: 2,
  refunded: 1,
  expired: 0,
};

export function BuyerEscrowClient({
  initialOrder,
  defaultBuyerPhone = "",
  defaultBuyerEmail = "",
  isSignedIn = false,
  sellerBusiness,
}: {
  initialOrder: Order;
  defaultBuyerPhone?: string;
  defaultBuyerEmail?: string;
  isSignedIn?: boolean;
  sellerBusiness?: SellerBusinessSummary;
}) {
  const [order, setOrder] = useState<Order>(initialOrder);
  const [buyerPhone, setBuyerPhone] = useState(defaultBuyerPhone);
  const [buyerEmail, setBuyerEmail] = useState(defaultBuyerEmail);
  const [cardholderName, setCardholderName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvc, setCardCvc] = useState("");
  const [cardCurrency, setCardCurrency] = useState("KES");
  const [loading, setLoading] = useState(false);
  const [actionTab, setActionTab] = useState<
    "delivered" | "reject" | "not_delivered"
  >("delivered");
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectionOption, setRejectionOption] = useState<
    "refund_only" | "request_replacement"
  >("refund_only");
  const [testPin, setTestPin] = useState<string | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<PaymentMethod>("mpesa");
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    if (
      order.status !== "paid_held" &&
      order.status !== "dispatched" &&
      order.status !== "not_received"
    ) {
      return;
    }
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [order.status]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`buyer-order-${order.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${order.id}`,
        },
        (payload) => {
          setOrder(payload.new as Order);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [order.id]);

  const currentStep = STEP_INDEX[order.status];
  const buyerTotalKes =
    Number(order.item_price) +
    Number(order.delivery_fee) +
    Number(order.gateway_fee) +
    Number(order.platform_fee);
  const sellerPayoutKes = Math.max(
    0,
    Number(order.item_price) + Number(order.delivery_fee)
  );
  const activeChargeKes =
    order.status === "replacement_pending"
      ? Number(order.delivery_fee) +
        calculateKopoKopoCollectionFee(Number(order.delivery_fee))
      : buyerTotalKes;
  const cardQuote = convertKesToCurrency(activeChargeKes, cardCurrency);

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const normalized = normalizeKenyanPhone(buyerPhone);
    if (!normalized) {
      setError(
        "Enter a valid phone number (e.g. 254712345678 or 0712345678)."
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail.trim())) {
      setError(
        "Enter a valid email address to receive your 5-digit Release PIN and order updates."
      );
      return;
    }

    const cardDigits = cardNumber.replace(/\D/g, "");
    if (selectedPaymentMethod === "card") {
      if (cardholderName.trim().length < 2) {
        setError("Enter the cardholder's full name.");
        return;
      }
      if (cardDigits.length < 13 || cardDigits.length > 19) {
        setError("Enter a valid 13–19 digit card number.");
        return;
      }
      const expiryMatch = cardExpiry.match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
      if (!expiryMatch) {
        setError("Enter a valid expiry date in MM/YY format.");
        return;
      }
      const expMonth = Number(expiryMatch[1]);
      const expYear = 2000 + Number(expiryMatch[2]);
      const nowDate = new Date();
      if (
        expYear < nowDate.getFullYear() ||
        (expYear === nowDate.getFullYear() &&
          expMonth < nowDate.getMonth() + 1)
      ) {
        setError("This card appears to be expired.");
        return;
      }
      if (!/^\d{3,4}$/.test(cardCvc.trim())) {
        setError("Enter a valid 3 or 4 digit security code (CVC).");
        return;
      }
    }

    setLoading(true);
    try {
      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const endpoint =
        order.status === "replacement_pending"
          ? `${apiUrl}/api/payments/replacement-delivery`
          : `${apiUrl}/api/payments/kopokopo/stk-push`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          short_code: order.short_code,
          buyer_phone: normalized,
          buyer_email: buyerEmail.trim(),
          payment_method: selectedPaymentMethod,
          ...(selectedPaymentMethod === "card"
            ? {
                cardholder_name: cardholderName.trim(),
                card_last4: cardDigits.slice(-4),
                payment_currency: cardCurrency,
              }
            : {}),
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        test_pin?: string;
        checkout_url?: string;
        order?: Order;
      };

      if (payload.checkout_url) {
        window.location.href = payload.checkout_url;
        return;
      }

      if (!response.ok || !payload.order) {
        setError(payload.error ?? "Payment could not be initiated.");
        return;
      }

      if (payload.test_pin) {
        setTestPin(payload.test_pin);
      }
      setOrder(payload.order);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to initiate M-Pesa payment."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmDelivery() {
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: rpcError } = await supabase.rpc(
        "confirm_order_delivery",
        { p_short_code: order.short_code }
      );

      if (rpcError || !data) {
        setError(rpcError?.message ?? "Unable to confirm delivery.");
        return;
      }

      setOrder(data as Order);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to confirm delivery."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleRejectAtGate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedReason = rejectionReason.trim();
    if (trimmedReason.length < 3) {
      setError("Please enter a reason for rejecting this item before refunding.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const headers: HeadersInit = { "Content-Type": "application/json" };
      if (session?.access_token) {
        headers.Authorization = `Bearer ${session.access_token}`;
      }

      const response = await fetch(`${apiUrl}/api/orders/reject`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          short_code: order.short_code,
          rejection_reason: trimmedReason,
          resolution_preference: rejectionOption,
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        order?: Order;
      };

      if (!response.ok || !payload.order) {
        setError(payload.error ?? "Unable to reject order.");
        return;
      }

      setOrder(payload.order);
      setRejectionReason("");
      setActionTab("delivered");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject order.");
    } finally {
      setLoading(false);
    }
  }

  async function handleNotReceived() {
    setError(null);
    setLoading(true);
    try {
      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const response = await fetch(`${apiUrl}/api/orders/not-received`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ short_code: order.short_code }),
      });

      const payload = (await response.json()) as {
        error?: string;
        order?: Order;
      };

      if (!response.ok || !payload.order) {
        setError(payload.error ?? "Unable to report item not received.");
        return;
      }

      setOrder(payload.order);
      setActionTab("delivered");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to report item not received."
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
                Protected Pay-on-Delivery
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {!isSignedIn && (
              <Link
                href={`/login?next=/p/${order.short_code}`}
                className="inline-flex min-h-[36px] items-center rounded-full border border-neutral-800 bg-[#090D16] px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-[#00C853] hover:text-white"
              >
                Sign in
              </Link>
            )}
            <ThemeToggle />
            <span className="rounded-lg border border-neutral-800 bg-[#090D16] px-2.5 py-1 font-mono text-xs font-bold text-[#00C853]">
              {formatOrderNumber(order.short_code)}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-3.5 px-3.5 pt-4">
        <section className="rounded-2xl border border-teal-950/60 bg-[#090D16] p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#00C853]">
                Escrow Order &middot;{" "}
                <span className="font-mono">
                  {formatOrderNumber(order.short_code)}
                </span>
              </p>
              <h1 className="mt-0.5 text-lg font-bold leading-snug text-white">
                {order.item_name}
              </h1>
            </div>
            <StatusBadge status={order.status} />
          </div>

          {order.status !== "rejected" && (
            <div className="mt-4 grid grid-cols-4 gap-1.5">
              {STEPS.map((step, index) => {
                const done = index <= currentStep;
                return (
                  <div key={step.key} className="text-center">
                    <div
                      className={`h-1.5 rounded-full ${
                        done ? "bg-[#00C853]" : "bg-neutral-800"
                      }`}
                    />
                    <span
                      className={`mt-1 block text-[10px] font-semibold ${
                        done ? "text-[#00C853]" : "text-slate-500"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {order.order_items && order.order_items.length > 0 ? (
            <div className="mt-4 space-y-2 rounded-xl border border-neutral-800 bg-black/70 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Items in this Order ({order.order_items.length})
              </p>
              <ul className="divide-y divide-neutral-800">
                {order.order_items.map((item, idx) => (
                  <li key={`${item.name}-${idx}`} className="py-2 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white">
                          {item.name}
                        </p>
                        {item.description && (
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {item.description}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold text-slate-200">
                        {formatKes(item.price)}
                      </span>
                    </div>
                    {item.images && item.images.length > 0 && (
                      <div className="mt-2 flex gap-2 overflow-x-auto">
                        {item.images.map((url, imgIdx) => (
                          <a
                            key={`${url}-${imgIdx}`}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-neutral-800"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={url}
                              alt={item.name}
                              className="h-full w-full object-cover"
                            />
                          </a>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            (order.item_description ||
              (order.item_images && order.item_images.length > 0)) && (
              <div className="mt-3 space-y-2">
                {order.item_description && (
                  <p className="text-xs text-slate-300">
                    {order.item_description}
                  </p>
                )}
                {order.item_images && order.item_images.length > 0 && (
                  <>
                    <div className="flex gap-2 overflow-x-auto">
                      {order.item_images.map((url, idx) => (
                        <a
                          key={`${url}-${idx}`}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-neutral-800"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt={order.item_name}
                            className="h-full w-full object-cover"
                          />
                        </a>
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Seller-uploaded photo(s) are locked to this order record.{" "}
                      <Link
                        href="/terms#prohibited"
                        target="_blank"
                        className="font-semibold text-[#00C853] underline"
                      >
                        Prohibited Items Policy
                      </Link>
                    </p>
                  </>
                )}
              </div>
            )
          )}

          {/* Optional Seller Business / Storefront Showcase */}
          {(sellerBusiness?.business_name ||
            sellerBusiness?.business_category ||
            sellerBusiness?.business_description ||
            (sellerBusiness?.business_gallery?.length ?? 0) > 0) && (
            <div className="mt-4 rounded-xl border border-teal-950/60 bg-black/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                  <Building2 className="h-3.5 w-3.5 text-[#14B8A6]" />
                  <span>
                    {sellerBusiness?.business_name || "Verified Seller"}
                  </span>
                </div>
                {sellerBusiness?.business_category && (
                  <span className="rounded-full bg-[#14B8A6]/15 px-2 py-0.5 text-[10px] font-semibold text-[#14B8A6]">
                    {sellerBusiness.business_category}
                  </span>
                )}
              </div>
              {sellerBusiness?.business_description && (
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                  {sellerBusiness.business_description}
                </p>
              )}
              {sellerBusiness?.business_gallery &&
                sellerBusiness.business_gallery.length > 0 && (
                  <div className="mt-2 flex gap-2 overflow-x-auto">
                    {sellerBusiness.business_gallery.map((url, idx) => (
                      <a
                        key={`${url}-${idx}`}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-neutral-800"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={
                            sellerBusiness.business_name ?? "Business showcase"
                          }
                          className="h-full w-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                )}
            </div>
          )}

          {/* Price Breakdown */}
          <div className="mt-4 space-y-2 rounded-xl border border-neutral-800 bg-black/70 p-3.5 text-sm">
            <div className="flex justify-between text-slate-400">
              <span>Item Price</span>
              <span className="font-mono font-medium text-white">
                {formatKes(order.item_price)}
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Delivery Fee (Non-refundable)</span>
              <span className="font-mono font-medium text-white">
                {formatKes(order.delivery_fee)}
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Protection Fee (0.8%)</span>
              <span className="font-mono font-medium text-white">
                {formatKes(order.platform_fee)}
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Kopo Kopo Gateway Fee</span>
              <span className="font-mono font-medium text-white">
                {formatKes(order.gateway_fee)}
              </span>
            </div>
            <div className="flex justify-between border-t border-neutral-800 pt-2 text-base font-bold text-white">
              <span>Total</span>
              <span className="font-mono text-[#00C853]">
                {formatKes(buyerTotalKes)}
              </span>
            </div>
            <p className="pt-1 text-[11px] leading-relaxed text-slate-400">
              If you reject the order at the doorstep, 100% of your Item Price (
              {formatKes(order.item_price)}) is refunded to your original
              payment method. Delivery and protection fees are non-refundable.
            </p>
          </div>

          {error && (
            <div className="mt-3.5 rounded-xl border border-[#FF3B30]/40 bg-[#FF3B30]/10 px-3.5 py-2.5 text-xs font-medium text-[#FF3B30]">
              {error}
            </div>
          )}

          {/* requested / link_sent / replacement_pending -> Pay Safely */}
          {(order.status === "link_sent" ||
            order.status === "requested" ||
            order.status === "replacement_pending") && (
            <form onSubmit={handlePay} className="mt-4 space-y-3">
              {order.status === "replacement_pending" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                  <p className="font-bold">
                    Replacement Requested ({formatOrderNumber(order.short_code)})
                  </p>
                  <p className="mt-1 leading-relaxed text-amber-900">
                    Your Item Price ({formatKes(order.item_price)}) remains
                    safely held in escrow. Pay the new Delivery Fee (
                    {formatKes(order.delivery_fee)} +{" "}
                    {formatKes(
                      calculateKopoKopoCollectionFee(Number(order.delivery_fee))
                    )}{" "}
                    gateway fee) to reactivate this order and generate a fresh
                    5-digit Release PIN.
                  </p>
                  {order.rejection_reason && (
                    <p className="mt-1.5 text-[11px] text-amber-800">
                      <strong>Reason:</strong> {order.rejection_reason}
                    </p>
                  )}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-800 bg-black/70 px-3.5 py-2.5 text-xs text-slate-300">
                <span className="flex items-center gap-1.5 font-medium">
                  <Clock className="h-3.5 w-3.5 text-[#14B8A6]" />
                  Seller&apos;s Delivery Window:{" "}
                  <strong className="text-white">
                    {formatDeliveryDuration(order.delivery_window_hours)}
                  </strong>
                </span>
                <span className="text-[11px] font-semibold text-[#14B8A6]">
                  Non-Delivery Grace:{" "}
                  {getGracePeriodHours(order.delivery_window_hours)}h
                </span>
              </div>
              <PaymentMethods
                compact
                selectedMethod={selectedPaymentMethod}
                onSelectMethod={setSelectedPaymentMethod}
              />
              <div>
                <label
                  htmlFor="buyer_email"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
                >
                  Email Address (for 5-Digit Release PIN &amp; Timer Alerts)
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-slate-400" />
                  <input
                    id="buyer_email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="johndoe@gmail.com"
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                    className="w-full rounded-xl border border-neutral-800 bg-black py-3 pr-3.5 pl-10 text-sm text-white outline-none focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
                  />
                </div>
                {!isSignedIn && (
                  <p className="mt-1 text-[11px] text-slate-400">
                    Guest checkout enabled for your privacy — no account
                    required.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="buyer_phone"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
                >
                  {selectedPaymentMethod === "mpesa"
                    ? "M-Pesa Phone Number"
                    : selectedPaymentMethod === "airtel_money"
                      ? "Airtel Money Phone Number"
                      : "Contact Phone Number (for Order Updates)"}
                </label>
                <div className="relative mt-1.5">
                  <Smartphone className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-slate-400" />
                  <input
                    id="buyer_phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    placeholder={
                      selectedPaymentMethod === "airtel_money"
                        ? "254731234567"
                        : "254712345678"
                    }
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    className="w-full rounded-xl border border-neutral-800 bg-black py-3 pr-3.5 pl-10 font-mono text-base text-white outline-none focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
                  />
                </div>
                {selectedPaymentMethod === "card" && (
                  <div className="mt-3 space-y-3 rounded-xl border border-neutral-800 bg-black/80 p-4">
                    <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="flex h-4 w-4 items-center justify-center rounded-full border-4 border-[#00C853] bg-black" />
                        <span className="text-xs font-bold text-white">
                          Credit or debit card
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CardsIcon />
                        <Lock className="h-4 w-4 text-slate-400" />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="card_currency"
                        className="block text-xs font-semibold text-slate-300"
                      >
                        Card billing currency
                      </label>
                      <select
                        id="card_currency"
                        value={cardCurrency}
                        onChange={(e) => setCardCurrency(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-neutral-800 bg-[#090D16] px-3 py-2.5 text-sm font-medium text-white outline-none focus:border-[#00C853]"
                      >
                        {SUPPORTED_CARD_CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code} — {c.label} ({c.symbol})
                          </option>
                        ))}
                      </select>
                      <div className="mt-2 flex items-center justify-between rounded-lg border border-neutral-800 bg-[#090D16] px-3 py-2 text-xs text-slate-300">
                        <span>
                          Total in{" "}
                          <strong className="font-mono text-white">
                            {cardQuote.currency}
                          </strong>
                        </span>
                        <span className="font-mono font-bold text-[#00C853]">
                          {formatCurrencyAmount(
                            cardQuote.amount,
                            cardQuote.currency
                          )}
                        </span>
                      </div>
                      {cardQuote.currency !== "KES" && (
                        <p className="mt-1 text-[11px] text-slate-400">
                          Locked FX rate: 1 KES = {cardQuote.fxRate}{" "}
                          {cardQuote.currency} · Escrow ledger settles in{" "}
                          {formatKes(activeChargeKes)}; card refunds return in{" "}
                          {cardQuote.currency}.
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="cardholder_name"
                        className="block text-xs font-semibold text-slate-300"
                      >
                        Full name
                      </label>
                      <input
                        id="cardholder_name"
                        type="text"
                        autoComplete="cc-name"
                        required
                        placeholder="Jane Wanjiku Kamau"
                        value={cardholderName}
                        onChange={(e) => setCardholderName(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-neutral-800 bg-[#090D16] px-3 py-2.5 text-sm text-white outline-none focus:border-[#00C853]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="card_number"
                        className="block text-xs font-semibold text-slate-300"
                      >
                        Card number
                      </label>
                      <div className="relative mt-1">
                        <CreditCard className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          id="card_number"
                          type="text"
                          inputMode="numeric"
                          autoComplete="cc-number"
                          required
                          maxLength={23}
                          placeholder="0000 0000 0000 0000"
                          value={cardNumber}
                          onChange={(e) => {
                            const digits = e.target.value
                              .replace(/\D/g, "")
                              .slice(0, 19);
                            const grouped =
                              digits.match(/.{1,4}/g)?.join(" ") ?? "";
                            setCardNumber(grouped);
                          }}
                          className="w-full rounded-lg border border-neutral-800 bg-[#090D16] py-2.5 pr-3 pl-9 font-mono text-sm text-white outline-none focus:border-[#00C853]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="card_expiry"
                          className="block text-xs font-semibold text-slate-800"
                        >
                          Expiry date
                        </label>
                        <input
                          id="card_expiry"
                          type="text"
                          inputMode="numeric"
                          autoComplete="cc-exp"
                          required
                          maxLength={5}
                          placeholder="MM/YY"
                          value={cardExpiry}
                          onChange={(e) => {
                            const digits = e.target.value
                              .replace(/\D/g, "")
                              .slice(0, 4);
                            const formatted =
                              digits.length > 2
                                ? `${digits.slice(0, 2)}/${digits.slice(2)}`
                                : digits;
                            setCardExpiry(formatted);
                          }}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="card_cvc"
                          className="block text-xs font-semibold text-slate-800"
                        >
                          Security code
                        </label>
                        <div className="relative mt-1">
                          <input
                            id="card_cvc"
                            type="password"
                            inputMode="numeric"
                            autoComplete="cc-csc"
                            required
                            maxLength={4}
                            placeholder="CVC"
                            value={cardCvc}
                            onChange={(e) =>
                              setCardCvc(
                                e.target.value.replace(/\D/g, "").slice(0, 4)
                              )
                            }
                            className="w-full rounded-lg border border-neutral-800 bg-[#090D16] py-2.5 pr-9 pl-3 font-mono text-sm text-white outline-none focus:border-[#00C853]"
                          />
                          <span
                            title="3-digit code on the back of your card (4 digits on Amex)"
                            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400"
                          >
                            <HelpCircle className="h-4 w-4" />
                          </span>
                        </div>
                      </div>
                    </div>

                  </div>
                )}
              </div>

              <div className="sticky bottom-3 z-20 pt-1">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#00C853] px-4 py-3.5 text-base font-extrabold text-black shadow-[0_0_24px_rgba(0,200,83,0.3)] transition hover:bg-[#10B981] active:scale-[0.99] disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                  {order.status === "replacement_pending"
                    ? `Pay Delivery Fee (${
                        selectedPaymentMethod === "card"
                          ? formatCurrencyAmount(
                              cardQuote.amount,
                              cardQuote.currency
                            )
                          : formatKes(activeChargeKes)
                      }) & Reactivate`
                    : selectedPaymentMethod === "mpesa"
                      ? "Pay Safely with M-Pesa"
                      : selectedPaymentMethod === "airtel_money"
                        ? "Pay Safely with Airtel Money"
                        : `Pay ${formatCurrencyAmount(
                            cardQuote.amount,
                            cardQuote.currency
                          )} with Card`}
                </button>
              </div>

              <p className="text-center text-[11px] leading-relaxed text-slate-400">
                Money stays in PayOnDrop escrow until your order is delivered
                and you share your 5-digit Release PIN.
              </p>
            </form>
          )}

          {/* paid_held / dispatched / not_received -> Countdown, Paused Banner & Actions */}
          {(order.status === "paid_held" ||
            order.status === "dispatched" ||
            order.status === "not_received") && (
            <div className="mt-4 space-y-3">
              {(order.status === "paid_held" || order.status === "dispatched") && (
                <div className="flex items-center justify-between rounded-xl border border-[#14B8A6]/40 bg-[#14B8A6]/10 px-3.5 py-2.5 text-xs text-[#14B8A6]">
                  <div className="flex items-center gap-2 font-semibold">
                    <Clock className="h-4 w-4" />
                    <span>
                      {formatDeliveryDuration(order.delivery_window_hours)}{" "}
                      Delivery Window
                    </span>
                  </div>
                  <span className="font-mono font-bold text-white">
                    {nowMs !== null
                      ? formatCountdown(
                          order.delivery_deadline_at
                            ? new Date(order.delivery_deadline_at).getTime()
                            : new Date(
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
                <div className="rounded-xl border border-[#FFB300]/40 bg-[#FFB300]/10 p-3.5 text-xs text-[#FFB300]">
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-4 w-4" />
                      {getGracePeriodHours(order.delivery_window_hours)}h Seller
                      Grace Period
                    </span>
                    <span className="font-mono text-sm font-extrabold text-white">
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
                  <p className="mt-1.5 leading-relaxed text-amber-200">
                    Auto-release paused. Seller has{" "}
                    {getGracePeriodHours(order.delivery_window_hours)} hours to
                    complete delivery or you will receive an automatic refund of
                    your Item Price + Delivery Fee.
                  </p>
                </div>
              )}

              <div
                className={`grid gap-1 rounded-xl border border-neutral-800 bg-black p-1 ${
                  order.status === "paid_held" || order.status === "dispatched"
                    ? "grid-cols-3"
                    : "grid-cols-2"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActionTab("delivered");
                    setError(null);
                  }}
                  className={`rounded-lg px-2 py-2 text-[11px] font-bold transition ${
                    actionTab === "delivered"
                      ? "bg-[#00C853] text-black"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Delivered (PIN)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionTab("reject");
                    setError(null);
                  }}
                  className={`rounded-lg px-2 py-2 text-[11px] font-bold transition ${
                    actionTab === "reject"
                      ? "bg-[#FF3B30] text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Reject at Doorstep
                </button>
                {(order.status === "paid_held" ||
                  order.status === "dispatched") && (
                  <button
                    type="button"
                    onClick={() => {
                      setActionTab("not_delivered");
                      setError(null);
                    }}
                    className={`rounded-lg px-2 py-2 text-[11px] font-bold transition ${
                      actionTab === "not_delivered"
                        ? "bg-[#FFB300] text-black"
                        : "text-[#FFB300] hover:bg-[#FFB300]/10"
                    }`}
                  >
                    Order Not Delivered
                  </button>
                )}
              </div>

              {actionTab === "not_delivered" &&
                (order.status === "paid_held" ||
                  order.status === "dispatched") && (
                  <div className="rounded-xl border border-[#FFB300]/40 bg-[#FFB300]/10 p-3 text-xs text-amber-200">
                    <p className="leading-relaxed font-medium">
                      <strong className="font-mono text-white">
                        {formatOrderNumber(order.short_code)}
                      </strong>{" "}
                      ({formatDeliveryDuration(order.delivery_window_hours)}{" "}
                      delivery window): Reporting non-delivery pauses
                      auto-release and notifies the seller with a final{" "}
                      <strong className="text-white">
                        {getGracePeriodHours(order.delivery_window_hours)}-hour
                        grace period
                      </strong>{" "}
                      to complete delivery. If still undelivered when the grace
                      timer ends, 100% of your Item Price + Delivery Fee is
                      automatically refunded to your original payment method
                      (Protection &amp; processing fees are non-refundable).
                    </p>
                    <p className="mt-2 rounded-lg border border-[#FFB300]/25 bg-black/50 px-2.5 py-1.5 text-[11px] text-amber-100/90">
                      <strong className="text-[#FFB300]">
                        Tiered Grace Schedule:
                      </strong>{" "}
                      2h–6h &rarr; 2h grace &middot; 7h–23h &rarr; 6h grace
                      &middot; 24h–1 week &rarr; 12h grace &middot; 1–2 weeks
                      &rarr; 24h grace.
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setActionTab("delivered")}
                        className="flex-1 rounded-lg border border-neutral-800 bg-black py-2 text-xs font-semibold text-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleNotReceived}
                        className="flex-1 rounded-lg bg-[#FFB300] py-2 text-xs font-bold text-black hover:bg-amber-400 disabled:opacity-60"
                      >
                        {loading ? "Reporting..." : "Confirm Order Not Delivered"}
                      </button>
                    </div>
                  </div>
                )}

              {actionTab === "delivered" && (
                <div className="space-y-3">
                  <div className="amoled-pin-card rounded-xl border border-[#00C853]/40 bg-gradient-to-br from-[#00C853]/15 via-[#090D16] to-[#0D9488]/15 p-4">
                    <div className="flex items-start gap-2.5">
                      <MessageSquareLock className="mt-0.5 h-5 w-5 shrink-0 text-[#00C853]" />
                      <div>
                        <p className="text-sm font-bold text-white">
                          5-Digit Release PIN Active
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-300">
                          Your{" "}
                          <strong className="text-[#00C853]">
                            one-time 5-digit Release PIN
                          </strong>{" "}
                          and order details for{" "}
                          <strong className="font-mono text-white">
                            {formatOrderNumber(order.short_code)}
                          </strong>{" "}
                          have been sent to your email{" "}
                          <span className="font-mono font-semibold text-white">
                            {order.buyer_email ||
                              buyerEmail ||
                              defaultBuyerEmail ||
                              "on file"}
                          </span>
                          . Once the seller confirms dispatch, your{" "}
                          {formatDeliveryDuration(order.delivery_window_hours)}{" "}
                          delivery timer starts automatically. Share this PIN
                          only after receiving and inspecting your order.
                        </p>
                        {testPin && (
                          <p className="mt-2.5 inline-block rounded-lg border border-[#00C853]/50 bg-black px-3 py-1.5 font-mono text-sm font-extrabold tracking-widest text-[#00C853]">
                            PIN: {testPin}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {(order.status === "dispatched" ||
                    order.status === "not_received") && (
                    <div className="rounded-xl border border-[#14B8A6]/40 bg-[#14B8A6]/10 p-3.5 text-xs text-slate-200">
                      <div className="flex items-center gap-2 font-bold text-[#14B8A6]">
                        <Truck className="h-4 w-4" />
                        Order Dispatched
                      </div>
                      {order.rider_phone && (
                        <p className="mt-1 flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          Courier / Delivery Contact:{" "}
                          <a
                            href={`tel:+${order.rider_phone}`}
                            className="font-mono font-bold text-white underline"
                          >
                            +{order.rider_phone}
                          </a>
                        </p>
                      )}
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleConfirmDelivery}
                        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00C853] px-4 py-3 text-sm font-extrabold text-black shadow-xs hover:bg-[#10B981] disabled:opacity-60"
                      >
                        {loading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        Mark as Completed &amp; Release Funds
                      </button>
                    </div>
                  )}
                </div>
              )}

              {actionTab === "reject" && (
                <form
                  onSubmit={handleRejectAtGate}
                  className="space-y-3 rounded-xl border border-[#FF3B30]/40 bg-[#FF3B30]/10 p-4"
                >
                  <div>
                    <p className="text-sm font-bold text-[#FF3B30]">
                      Reject Order at Doorstep ({formatOrderNumber(order.short_code)})
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      Tell us why you are rejecting this order before your refund
                      of{" "}
                      <span className="font-mono font-semibold text-white">
                        {formatKes(order.item_price)}
                      </span>{" "}
                      is processed (delivery fee of{" "}
                      <span className="font-mono font-semibold text-white">
                        {formatKes(order.delivery_fee)}
                      </span>{" "}
                      and 0.8% protection fee are non-refundable).
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-200">
                      What would you like to do?
                    </p>
                    <label
                      className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-xs transition ${
                        rejectionOption === "refund_only"
                          ? "border-[#FF3B30] bg-black ring-1 ring-[#FF3B30]/40"
                          : "border-neutral-800 bg-black/60"
                      }`}
                    >
                      <input
                        type="radio"
                        name="rejection_option"
                        checked={rejectionOption === "refund_only"}
                        onChange={() => setRejectionOption("refund_only")}
                        className="mt-0.5 accent-[#FF3B30]"
                      />
                      <span>
                        <strong className="block text-white">
                          Reject completely &amp; wait for refund
                        </strong>
                        <span className="text-[11px] text-slate-400">
                          Return the rejected order; 100% of Item Price (
                          {formatKes(order.item_price)}) is refunded to your
                          original payment method.
                        </span>
                      </span>
                    </label>
                    <label
                      className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-xs transition ${
                        rejectionOption === "request_replacement"
                          ? "border-[#FF3B30] bg-black ring-1 ring-[#FF3B30]/40"
                          : "border-neutral-800 bg-black/60"
                      }`}
                    >
                      <input
                        type="radio"
                        name="rejection_option"
                        checked={rejectionOption === "request_replacement"}
                        onChange={() =>
                          setRejectionOption("request_replacement")
                        }
                        className="mt-0.5 accent-[#FF3B30]"
                      />
                      <span>
                        <strong className="block text-white">
                          Return order &amp; request another item
                        </strong>
                        <span className="text-[11px] text-slate-400">
                          Return the rejected order; seller is notified to send
                          a replacement link (new delivery fee + 0.8% protection
                          fee apply).
                        </span>
                      </span>
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "Wrong size or item",
                      "Damaged or defective",
                      "Not as described",
                      "Late delivery",
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setRejectionReason(preset)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                          rejectionReason === preset
                            ? "border-[#FF3B30] bg-[#FF3B30] text-white"
                            : "border-neutral-800 bg-black text-slate-300 hover:border-neutral-700"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label
                      htmlFor="rejection_reason"
                      className="block text-xs font-semibold text-slate-200"
                    >
                      Reason for Rejection <span className="text-[#FF3B30]">*</span>
                    </label>
                    <textarea
                      id="rejection_reason"
                      rows={3}
                      required
                      minLength={3}
                      placeholder="Describe the issue with the delivered item..."
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3 py-2 text-xs text-white outline-none focus:border-[#FF3B30]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF3B30] px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-rose-600 disabled:opacity-60"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <AlertOctagon className="h-4 w-4" />
                    )}
                    Submit Rejection &amp; Request Refund
                  </button>
                </form>
              )}
            </div>
          )}

          {order.status === "completed" && (
            <div className="mt-4 rounded-xl border border-[#00C853]/40 bg-[#00C853]/10 p-4 text-sm text-[#00C853]">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4" />
                Delivery Confirmed
              </div>
              <p className="mt-1 text-xs text-slate-200">
                Funds ({formatKes(sellerPayoutKes)}) have been credited
                to the seller&apos;s PayOnDrop wallet.
              </p>
            </div>
          )}

          {order.status === "rejected" && (
            <div className="mt-4 rounded-xl border border-[#FF3B30]/40 bg-[#FF3B30]/10 p-4 text-sm text-[#FF3B30]">
              <div className="flex items-center gap-2 font-bold">
                <AlertOctagon className="h-4 w-4" />
                Order Rejected on Delivery
              </div>
              <p className="mt-1 text-xs text-slate-200">
                Order{" "}
                <strong className="font-mono text-white">
                  {formatOrderNumber(order.short_code)}
                </strong>{" "}
                has been marked as rejected. Your refund of{" "}
                {formatKes(order.item_price)} is routed back to your original
                payment method
                {order.payment_reference
                  ? ` (Ref: ${order.payment_reference})`
                  : ""}
                .
              </p>
              {order.rejection_reason && (
                <p className="mt-2 rounded-lg border border-neutral-800 bg-black px-2.5 py-1.5 text-xs text-slate-200">
                  <span className="font-semibold text-[#FF3B30]">Reason:</span>{" "}
                  {order.rejection_reason}
                </p>
              )}
            </div>
          )}

          {order.status === "refunded" && (
            <div className="mt-4 rounded-xl border border-[#14B8A6]/40 bg-[#14B8A6]/10 p-4 text-sm text-[#14B8A6]">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4" />
                Escrow Refunded
              </div>
              <p className="mt-1 text-xs text-slate-200">
                Order{" "}
                <strong className="font-mono text-white">
                  {formatOrderNumber(order.short_code)}
                </strong>{" "}
                refund: Item Price ({formatKes(order.item_price)}) + Delivery
                Fee ({formatKes(order.delivery_fee)}) returned to your original
                payment method
                {order.payment_reference
                  ? ` (Ref: ${order.payment_reference})`
                  : ""}
                .
              </p>
            </div>
          )}
          <div className="mt-4 rounded-xl border border-neutral-800 bg-black/70 px-3 py-2.5 text-[11px] text-slate-400">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Order No:{" "}
                <strong className="font-mono text-white">
                  {formatOrderNumber(order.short_code)}
                </strong>
              </span>
              {order.payment_reference && (
                <span>
                  Ref:{" "}
                  <strong className="font-mono text-white">
                    {order.payment_reference}
                  </strong>{" "}
                  ({(order.payment_method ?? "mpesa").toUpperCase()}
                  {order.payment_currency &&
                  order.payment_currency !== "KES" &&
                  order.payment_amount != null
                    ? ` · ${formatCurrencyAmount(
                        Number(order.payment_amount),
                        order.payment_currency
                      )}`
                    : ""}
                  )
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-slate-500">
              <span>Created: {formatTimestamp(order.created_at)}</span>
              {order.dispatched_at && (
                <span>Dispatched: {formatTimestamp(order.dispatched_at)}</span>
              )}
              {order.completed_at && (
                <span>Completed: {formatTimestamp(order.completed_at)}</span>
              )}
            </div>
          </div>
        </section>

        <p className="pt-2 text-center text-[11px] text-slate-400">
          Protected by PayOnDrop Escrow ·{" "}
          <Link
            href="/terms"
            target="_blank"
            className="font-semibold text-[#00C853] hover:underline"
          >
            Terms of Service
          </Link>{" "}
          ·{" "}
          <Link
            href="/privacy"
            target="_blank"
            className="font-semibold text-[#00C853] hover:underline"
          >
            Privacy Policy
          </Link>
        </p>
      </main>
    </div>
  );
}
