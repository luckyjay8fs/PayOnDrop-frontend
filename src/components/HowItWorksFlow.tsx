"use client";

import { useState } from "react";

type FlowOutcome = "happy" | "rejected";

function ConnectorArrow({
  color = "#00C853",
}: {
  color?: string;
}) {
  return (
    <div className="flex justify-center py-1" aria-hidden="true">
      <svg viewBox="0 0 24 28" className="h-7 w-6">
        <line
          x1="12"
          y1="0"
          x2="12"
          y2="20"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="4 3"
          className="animate-pulse"
        />
        <path
          d="M6.5 16.5 12 23.5l5.5-7"
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function HowItWorksFlow() {
  const [outcome, setOutcome] = useState<FlowOutcome>("happy");
  const isHappy = outcome === "happy";

  return (
    <section
      aria-label="How PayOnDrop Works"
      className="mx-auto w-full max-w-md bg-black px-0 py-2 text-white"
    >
      {/* Header Badge & Interactive 2-Tab Outcome Switcher */}
      <div className="mb-4 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-900/60 bg-[#0D1622] px-3.5 py-1 text-[11px] font-bold tracking-[0.14em] text-[#00C853] uppercase shadow-[0_0_18px_rgba(0,200,83,0.16)]">
          How Pay-On-Delivery Works
        </span>

        <div
          role="tablist"
          aria-label="Preview delivery outcome"
          className="mt-3 grid grid-cols-2 rounded-xl border border-teal-900/50 bg-[#0D1622] p-1 text-xs font-bold"
        >
          <button
            type="button"
            role="tab"
            aria-selected={isHappy}
            onClick={() => setOutcome("happy")}
            className={`min-h-[40px] rounded-lg px-2.5 py-2 transition ${
              isHappy
                ? "bg-[#00C853] text-black shadow-[0_0_16px_rgba(0,200,83,0.35)]"
                : "text-[#94A3B8] hover:text-white"
            }`}
          >
            Happy Delivery
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isHappy}
            onClick={() => setOutcome("rejected")}
            className={`min-h-[40px] rounded-lg px-2.5 py-2 transition ${
              !isHappy
                ? "bg-[#E53935] text-white shadow-[0_0_16px_rgba(229,57,53,0.35)]"
                : "text-[#94A3B8] hover:text-white"
            }`}
          >
            Rejected / Not Received
          </button>
        </div>
      </div>

      {/* Stage 1 — Seller Creates Link */}
      <div className="rounded-2xl border border-teal-900/50 bg-[#0D1622] p-4 shadow-[0_0_24px_rgba(13,148,136,0.08)]">
        <p className="text-center text-xs font-bold tracking-wider text-white uppercase">
          1. Seller Creates Link
        </p>

        <div className="mt-3 flex items-center justify-center gap-2.5">
          {/* Seller Avatar SVG */}
          <div className="flex flex-col items-center">
            <svg viewBox="0 0 44 44" className="h-11 w-11" aria-hidden="true">
              <circle cx="22" cy="22" r="20" fill="#0A192F" stroke="#00C853" strokeWidth="1.8" />
              <circle cx="22" cy="17" r="6" fill="#00C853" />
              <path
                d="M11.5 34c2-5.5 6-8 10.5-8s8.5 2.5 10.5 8"
                fill="#0D9488"
              />
            </svg>
            <span className="mt-1 text-[10px] font-medium text-[#94A3B8]">
              Seller
            </span>
          </div>

          {/* Phone + Parcel Tag (KSh / $) */}
          <svg viewBox="0 0 64 48" className="h-12 w-16 shrink-0" aria-hidden="true">
            <rect
              x="4"
              y="4"
              width="28"
              height="40"
              rx="5"
              fill="#000000"
              stroke="#0D9488"
              strokeWidth="1.6"
            />
            <path
              d="M18 14 25 18v8l-7 4-7-4v-8l7-4Z"
              fill="#0D9488"
              fillOpacity="0.25"
              stroke="#FFFFFF"
              strokeWidth="1.4"
            />
            <rect
              x="29"
              y="22"
              width="32"
              height="16"
              rx="8"
              fill="#00C853"
            />
            <text
              x="45"
              y="33"
              textAnchor="middle"
              fill="#000000"
              fontSize="7.5"
              fontWeight="800"
              fontFamily="ui-monospace, monospace"
            >
              KSh/$
            </text>
          </svg>

          {/* Glowing Link Icon */}
          <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0" aria-hidden="true">
            <circle cx="18" cy="18" r="16" fill="#00C853" fillOpacity="0.14" />
            <path
              d="M15 21 21 15M12.5 17.5l-2 2a3.5 3.5 0 0 0 5 5l2-2m1-9 2-2a3.5 3.5 0 0 1 5 5l-2 2"
              fill="none"
              stroke="#00C853"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>

          {/* Social Share Bubble */}
          <svg viewBox="0 0 44 40" className="h-10 w-11 shrink-0" aria-hidden="true">
            <rect
              x="3"
              y="5"
              width="38"
              height="26"
              rx="6"
              fill="#000000"
              stroke="#14B8A6"
              strokeWidth="1.6"
            />
            <path
              d="m7 10 15 10L37 10"
              fill="none"
              stroke="#00C853"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <p className="mt-2.5 text-center text-xs text-[#94A3B8]">
          Shared to Buyer via{" "}
          <span className="font-semibold text-white">
            WhatsApp, Instagram, or TikTok
          </span>
        </p>
      </div>

      <ConnectorArrow color="#00C853" />

      {/* Stage 2 — Buyer Pays into Escrow */}
      <div className="rounded-2xl border border-teal-900/50 bg-[#0D1622] p-4 shadow-[0_0_24px_rgba(0,200,83,0.08)]">
        <p className="text-center text-xs font-bold tracking-wider text-white uppercase">
          2. Buyer Pays into Escrow
        </p>

        <div className="mt-3 flex items-center justify-center gap-3">
          {/* Phone Tap Pay */}
          <svg viewBox="0 0 64 48" className="h-12 w-16 shrink-0" aria-hidden="true">
            <rect
              x="6"
              y="4"
              width="30"
              height="40"
              rx="5"
              fill="#000000"
              stroke="#14B8A6"
              strokeWidth="1.6"
            />
            <rect x="11" y="16" width="20" height="12" rx="3" fill="#00C853" />
            <text
              x="21"
              y="24.5"
              textAnchor="middle"
              fill="#000000"
              fontSize="7"
              fontWeight="900"
            >
              PAY
            </text>
            <rect
              x="39"
              y="10"
              width="20"
              height="13"
              rx="2.5"
              fill="#0A192F"
              stroke="#94A3B8"
              strokeWidth="1.2"
            />
            <line x1="41" y1="15" x2="57" y2="15" stroke="#00C853" strokeWidth="2" />
          </svg>

          <svg viewBox="0 0 28 20" className="h-5 w-7 shrink-0" aria-hidden="true">
            <path
              d="M2 10h22m-5-5 5 5-5 5"
              fill="none"
              stroke="#00C853"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          {/* Glowing Escrow Shield + Padlock */}
          <svg viewBox="0 0 56 52" className="h-13 w-14 shrink-0" aria-hidden="true">
            <path
              d="M28 4 46 11v14c0 11.5-7.8 20.4-18 23.5C17.8 45.4 10 36.5 10 25V11L28 4Z"
              fill="#00C853"
              fillOpacity="0.16"
              stroke="#00C853"
              strokeWidth="2"
            />
            <rect
              x="21"
              y="23"
              width="14"
              height="11"
              rx="2.5"
              fill="#00C853"
            />
            <path
              d="M24 23v-3.5a4 4 0 0 1 8 0V23"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <p className="mt-2 text-center text-[11px] font-semibold text-[#00C853]">
          M-Pesa · Airtel Money · Visa / Mastercard
        </p>
        <p className="mt-0.5 text-center text-xs text-[#94A3B8]">
          Funds locked safely — Seller notified to dispatch
        </p>
      </div>

      <ConnectorArrow color="#00C853" />

      {/* Stage 3 — Order Dispatched & Secret PIN */}
      <div className="rounded-2xl border border-teal-900/50 bg-[#0D1622] p-4 shadow-[0_0_24px_rgba(13,148,136,0.08)]">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold tracking-wider text-white uppercase">
            3. Order Dispatched &amp; Secret PIN
          </p>
          <span className="rounded-full border border-[#0D9488]/60 bg-black px-2 py-0.5 font-mono text-[10px] font-bold text-[#14B8A6]">
            2h–2w Timer
          </span>
        </div>

        <div className="mt-3 flex items-center justify-center gap-3">
          {/* Moving Parcel SVG */}
          <svg viewBox="0 0 64 46" className="h-11 w-16 shrink-0" aria-hidden="true">
            <line x1="2" y1="16" x2="15" y2="16" stroke="#00C853" strokeWidth="2" strokeLinecap="round" />
            <line x1="5" y1="23" x2="15" y2="23" stroke="#0D9488" strokeWidth="2" strokeLinecap="round" />
            <line x1="8" y1="30" x2="15" y2="30" stroke="#00C853" strokeWidth="2" strokeLinecap="round" />
            <path
              d="M38 8 54 16v16L38 40 22 32V16L38 8Z"
              fill="#0A192F"
              stroke="#14B8A6"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M22 16 38 24l16-8M38 24v16"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.6"
            />
          </svg>

          <svg viewBox="0 0 28 20" className="h-5 w-7 shrink-0" aria-hidden="true">
            <path
              d="M2 10h22m-5-5 5 5-5 5"
              fill="none"
              stroke="#00C853"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          {/* Glowing 5-Digit PIN Badge */}
          <div className="rounded-xl border border-[#00C853]/60 bg-black px-3.5 py-2 shadow-[0_0_18px_rgba(0,200,83,0.22)]">
            <span className="block text-[9px] font-bold tracking-widest text-[#00C853] uppercase">
              5-Digit PIN
            </span>
            <span className="mt-0.5 block font-mono text-base font-extrabold tracking-widest text-white">
              PIN: 48219
            </span>
          </div>
        </div>

        <p className="mt-2.5 text-center text-xs text-[#94A3B8]">
          Courier / Delivery Method · Buyer gets private email PIN + 2h–2w window
        </p>
      </div>

      {/* Stage 4 — Doorstep Inspection Split Connectors */}
      <div className="flex justify-center pt-1" aria-hidden="true">
        <svg viewBox="0 0 260 44" className="h-11 w-64">
          {/* Left Emerald Branch */}
          <path
            d="M130 0 C130 22, 65 14, 65 38"
            fill="none"
            stroke="#00C853"
            strokeWidth={isHappy ? "3" : "1.8"}
            strokeOpacity={isHappy ? "1" : "0.35"}
            strokeLinecap="round"
          />
          <path
            d="M59 32 65 40l6-8"
            fill="none"
            stroke="#00C853"
            strokeWidth={isHappy ? "3" : "1.8"}
            strokeOpacity={isHappy ? "1" : "0.35"}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Right Coral Branch */}
          <path
            d="M130 0 C130 22, 195 14, 195 38"
            fill="none"
            stroke="#E53935"
            strokeWidth={!isHappy ? "3" : "1.8"}
            strokeOpacity={!isHappy ? "1" : "0.35"}
            strokeLinecap="round"
          />
          <path
            d="M189 32 195 40l6-8"
            fill="none"
            stroke="#E53935"
            strokeWidth={!isHappy ? "3" : "1.8"}
            strokeOpacity={!isHappy ? "1" : "0.35"}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Stage 4 — Split Outcome Branch */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* Left Branch: Emerald #00C853 — PIN Entered */}
        <button
          type="button"
          onClick={() => setOutcome("happy")}
          className={`rounded-2xl border p-3.5 text-left transition ${
            isHappy
              ? "border-[#00C853] bg-[#0D1622] shadow-[0_0_24px_rgba(0,200,83,0.2)]"
              : "border-neutral-800 bg-[#0D1622]/60 opacity-55 hover:opacity-90"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="rounded-md bg-[#00C853]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#00C853] uppercase">
              PIN Entered
            </span>
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="#00C853" />
              <path
                d="m8 12.5 2.5 2.5 5.5-5.5"
                fill="none"
                stroke="#000000"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <p className="mt-2.5 text-xs font-bold text-white">
            Instant Wallet Release
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">
            Buyer shares PIN on inspection → funds release to Seller&apos;s
            Wallet (M-Pesa, Airtel Money, or Card/Bank).
          </p>
        </button>

        {/* Right Branch: Coral #E53935 — Rejected or Not Received */}
        <button
          type="button"
          onClick={() => setOutcome("rejected")}
          className={`rounded-2xl border p-3.5 text-left transition ${
            !isHappy
              ? "border-[#E53935] bg-[#0D1622] shadow-[0_0_24px_rgba(229,57,53,0.2)]"
              : "border-neutral-800 bg-[#0D1622]/60 opacity-55 hover:opacity-90"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="rounded-md bg-[#E53935]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#E53935] uppercase">
              Rejected / Late
            </span>
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="#E53935" />
              <path
                d="M15 9l-6 6M9 9l6 6"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <p className="mt-2.5 text-xs font-bold text-white">
            Auto-Refund Protection
          </p>
          <ul className="mt-1 space-y-1 text-[11px] leading-snug text-[#94A3B8]">
            <li>
              <strong className="text-white">Rejected:</strong> 100% Item Price
              refunded to Buyer; Delivery Fee to Seller.
            </li>
            <li>
              <strong className="text-white">
                Not Received (+2h–24h grace):
              </strong>{" "}
              100% Item + Delivery Fee refunded.
            </li>
          </ul>
        </button>
      </div>
    </section>
  );
}
