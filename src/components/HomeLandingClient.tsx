"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Smartphone,
  Truck,
} from "lucide-react";
import { PayOnDropLogo } from "@/components/PayOnDropLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  AirtelMoneyIcon,
  CardsIcon,
  MpesaIcon,
} from "@/components/PaymentMethods";
import { convertKesToCurrency, formatCurrencyAmount } from "@/lib/currency";
import { calculatePlatformFee, formatKes } from "@/lib/escrow";

export function HomeLandingClient() {
  const [displayCurrency, setDisplayCurrency] = useState<"KES" | "USD">("KES");
  const [priceInput, setPriceInput] = useState("2500");

  const rawNumber = Math.max(0, Number(priceInput) || 0);
  // If user types in USD mode, convert USD -> KES (1 USD = 129 KES) for exact tier check
  const itemKes =
    displayCurrency === "USD" ? Math.round(rawNumber * 129) : Math.round(rawNumber);
  const feeKes = calculatePlatformFee(itemKes);
  const feeUsd = convertKesToCurrency(feeKes, "USD").amount;
  const itemUsd = convertKesToCurrency(itemKes, "USD").amount;
  const isFreeTier = itemKes > 0 && itemKes <= 499;

  function handleCurrencySwitch(next: "KES" | "USD") {
    if (next === displayCurrency) return;
    if (next === "USD") {
      setPriceInput(itemKes > 0 ? String(convertKesToCurrency(itemKes, "USD").amount) : "20");
    } else {
      setPriceInput(itemKes > 0 ? String(itemKes) : "2500");
    }
    setDisplayCurrency(next);
  }

  return (
    <div className="min-h-screen flex flex-col bg-black text-white pb-24">
      {/* Compact AMOLED Top Bar */}
      <header className="sticky top-0 z-30 border-b border-neutral-900 bg-black/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-4 py-3">
          <Link href="/" className="shrink-0">
            <PayOnDropLogo size="sm" />
          </Link>

          <div className="flex items-center gap-1.5">
            {/* KES / USD Currency Toggle */}
            <div
              role="group"
              aria-label="Preview currency"
              className="inline-flex rounded-full border border-neutral-800 bg-[#090D16] p-0.5 text-[11px] font-bold"
            >
              <button
                type="button"
                onClick={() => handleCurrencySwitch("KES")}
                className={`min-h-[34px] rounded-full px-2.5 py-1 transition ${
                  displayCurrency === "KES"
                    ? "bg-[#00C853] text-black"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                KES
              </button>
              <button
                type="button"
                onClick={() => handleCurrencySwitch("USD")}
                className={`min-h-[34px] rounded-full px-2.5 py-1 transition ${
                  displayCurrency === "USD"
                    ? "bg-[#00C853] text-black"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                USD
              </button>
            </div>

            <ThemeToggle />

            <Link
              href="/login"
              className="inline-flex min-h-[40px] items-center rounded-full border border-teal-900/70 bg-[#090D16] px-3.5 py-1.5 text-xs font-bold text-white transition hover:border-[#00C853] hover:text-[#00C853]"
            >
              Login
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-3xl px-4 pt-7 pb-6 sm:pt-10">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-900/60 bg-[#090D16] px-3 py-1 text-[11px] font-semibold text-[#14B8A6]">
            <Lock className="h-3 w-3 text-[#00C853]" />
            Instagram · WhatsApp · TikTok · Facebook · X
          </div>

          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Safe Pay-on-Delivery Links for{" "}
            <span className="bg-gradient-to-r from-[#00C853] to-[#14B8A6] bg-clip-text text-transparent">
              Social Sellers Worldwide.
            </span>
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-slate-400 sm:text-base">
            Lock buyer funds in escrow before dispatch. Works with any{" "}
            <strong className="text-slate-200">Courier / Delivery Method</strong>{" "}
            — Rider, Courier, Postal, Matatu parcel, or In-Person Handover.
            Release funds only when the buyer shares their 4-digit PIN.
          </p>

          {/* Payment Method Badges */}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-xl border border-neutral-800 bg-[#090D16] px-3 py-1.5 text-xs font-semibold text-slate-200">
              <MpesaIcon />
              <span>M-Pesa</span>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-neutral-800 bg-[#090D16] px-3 py-1.5 text-xs font-semibold text-slate-200">
              <AirtelMoneyIcon />
              <span>Airtel Money</span>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-neutral-800 bg-[#090D16] px-3 py-1.5 text-xs font-semibold text-slate-200">
              <CardsIcon />
              <span>Visa / Mastercard (3DS)</span>
            </div>
          </div>
        </section>

        {/* Live Interactive Fee Calculator Card */}
        <section className="mx-auto max-w-3xl px-4 pb-8">
          <div className="rounded-2xl border border-[#00C853]/40 bg-[#090D16] p-4 shadow-[0_0_32px_rgba(0,200,83,0.12)] sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#00C853]/15 text-[#00C853]">
                  <Calculator className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Live Escrow Fee Calculator
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Free for items up to KES 499 · Only 0.8% above KES 499
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#00C853]/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#00C853]">
                {isFreeTier ? "FREE TIER" : "0.8% CAP"}
              </span>
            </div>

            <div className="mt-4">
              <label
                htmlFor="calc_price"
                className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400"
              >
                Enter Item Price ({displayCurrency === "KES" ? "KSh" : "USD $"})
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-sm font-bold text-[#00C853]">
                  {displayCurrency === "KES" ? "KSh" : "$"}
                </span>
                <input
                  id="calc_price"
                  type="number"
                  min={0}
                  inputMode="decimal"
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  placeholder={displayCurrency === "KES" ? "2500" : "20"}
                  className="w-full rounded-xl border border-neutral-800 bg-black py-3 pr-4 pl-12 font-mono text-lg font-bold text-white outline-none transition focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-neutral-800 bg-black/70 p-3">
                <span className="block text-[11px] text-slate-400">
                  Protection Fee
                </span>
                <span className="mt-1 block font-mono text-base font-extrabold text-[#00C853]">
                  {itemKes <= 499
                    ? displayCurrency === "USD"
                      ? "$0.00 (Free)"
                      : "KES 0 (Free)"
                    : displayCurrency === "USD"
                      ? `${formatCurrencyAmount(feeUsd, "USD")} (${formatKes(feeKes)})`
                      : formatKes(feeKes)}
                </span>
              </div>

              <div className="rounded-xl border border-neutral-800 bg-black/70 p-3">
                <span className="block text-[11px] text-slate-400">
                  Seller Payout on Delivery
                </span>
                <span className="mt-1 block font-mono text-base font-extrabold text-white">
                  {displayCurrency === "USD"
                    ? `${formatCurrencyAmount(itemUsd, "USD")}`
                    : formatKes(itemKes)}
                </span>
                <span className="mt-0.5 block text-[10px] text-[#14B8A6]">
                  100% of item price + delivery fee
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step Visual Flow */}
        <section className="mx-auto max-w-3xl px-4 pb-10">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#14B8A6]">
            How PayOnDrop Works
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-teal-950/60 bg-[#090D16] p-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00C853]/15 text-[#00C853]">
                <Smartphone className="h-4 w-4" />
              </div>
              <p className="mt-3 text-sm font-bold text-white">
                1. Create Link
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Snap a quick item photo, set price &amp; delivery fee, and share
                your link on WhatsApp, Instagram, or TikTok.
              </p>
            </div>

            <div className="rounded-2xl border border-teal-950/60 bg-[#090D16] p-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#14B8A6]/15 text-[#14B8A6]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <p className="mt-3 text-sm font-bold text-white">
                2. Escrow Held
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Buyer pays via M-Pesa, Airtel Money, or Card. Funds lock safely
                while you dispatch via your Courier / Delivery Method.
              </p>
            </div>

            <div className="rounded-2xl border border-teal-950/60 bg-[#090D16] p-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00C853]/15 text-[#00C853]">
                <Truck className="h-4 w-4" />
              </div>
              <p className="mt-3 text-sm font-bold text-white">
                3. 4-Digit PIN Release
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Buyer inspects at handover and shares their 4-digit PIN to
                release funds—or rejects for an instant refund.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-900 bg-[#090D16] px-4 py-3 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#00C853]" />
              48h Delivery Window + 12h Grace Net
            </span>
            <div className="flex items-center gap-4 font-semibold">
              <Link href="/terms" className="hover:text-white">
                Terms
              </Link>
              <Link href="/privacy" className="hover:text-white">
                Privacy
              </Link>
              <Link href="/legal" className="hover:text-white">
                Legal
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Sticky Bottom CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-900 bg-black/95 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto max-w-md">
          <Link
            href="/login"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#00C853] px-5 py-3.5 text-sm font-extrabold text-black shadow-[0_0_24px_rgba(0,200,83,0.3)] transition hover:bg-[#10B981] active:scale-[0.99]"
          >
            Create Free Protection Link
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
