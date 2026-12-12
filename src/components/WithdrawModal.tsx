"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, ArrowDownToLine, Info, Loader2, X } from "lucide-react";
import { formatKes, normalizeKenyanPhone } from "@/lib/escrow";
import type { PayoutChannel, WalletTransaction } from "@/lib/types";
import { AirtelMoneyIcon, CardsIcon, MpesaIcon } from "./PaymentMethods";

const MIN_WITHDRAWAL_KES = 100;
const MAX_WITHDRAWAL_KES = 250_000;
const KOPO_KOPO_OUTBOUND_FEE_KES = 50;

interface WithdrawModalProps {
  open: boolean;
  walletBalance: number;
  defaultPhone: string;
  hasRefunds?: boolean;
  isRefundOnly?: boolean;
  onClose: () => void;
  onSuccess: (result: {
    newBalance: number;
    transaction: WalletTransaction;
    netSent: number;
    payoutChannel: PayoutChannel;
    payoutDestination: string;
  }) => void;
}

const BANK_OPTIONS = [
  "KCB Bank",
  "Equity Bank",
  "Co-operative Bank",
  "NCBA Bank",
  "Absa Bank",
  "Stanbic Bank",
  "I&M Bank",
  "Other Bank",
] as const;

type CardBankMode = "bank" | "card";

export function WithdrawModal({
  open,
  walletBalance,
  defaultPhone,
  hasRefunds = false,
  isRefundOnly = false,
  onClose,
  onSuccess,
}: WithdrawModalProps) {
  const maxAllowed = Math.min(walletBalance, MAX_WITHDRAWAL_KES);
  const [payoutChannel, setPayoutChannel] = useState<PayoutChannel>("mpesa");
  const [cardBankMode, setCardBankMode] = useState<CardBankMode>("bank");
  const [bankName, setBankName] = useState<string>(BANK_OPTIONS[0]);
  const [customBankName, setCustomBankName] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [debitCardNumber, setDebitCardNumber] = useState("");
  const [amountInput, setAmountInput] = useState<string>("");
  const [destinationInput, setDestinationInput] = useState<string>(defaultPhone);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setPayoutChannel("mpesa");
      setCardBankMode("bank");
      setBankName(BANK_OPTIONS[0]);
      setCustomBankName("");
      setAccountHolder("");
      setAccountNumber("");
      setDebitCardNumber("");
      setAmountInput(maxAllowed >= MIN_WITHDRAWAL_KES ? String(Math.floor(maxAllowed)) : "");
      setDestinationInput(defaultPhone);
      setError(null);
    }
  }, [open, maxAllowed, defaultPhone]);

  if (!open) return null;

  const parsedAmount = Number(amountInput);
  const validAmount =
    Number.isFinite(parsedAmount) &&
    parsedAmount >= MIN_WITHDRAWAL_KES &&
    parsedAmount <= MAX_WITHDRAWAL_KES &&
    parsedAmount <= walletBalance;
  const netReceive =
    Number.isFinite(parsedAmount) && parsedAmount > KOPO_KOPO_OUTBOUND_FEE_KES
      ? Math.round((parsedAmount - KOPO_KOPO_OUTBOUND_FEE_KES) * 100) / 100
      : 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!Number.isFinite(parsedAmount) || parsedAmount < MIN_WITHDRAWAL_KES) {
      setError(`Minimum withdrawal is KES ${MIN_WITHDRAWAL_KES}.`);
      return;
    }

    if (parsedAmount > MAX_WITHDRAWAL_KES) {
      setError(
        `Maximum single M-Pesa transfer is KES ${MAX_WITHDRAWAL_KES.toLocaleString()}.`
      );
      return;
    }

    if (parsedAmount > walletBalance) {
      setError("Amount exceeds your available wallet balance.");
      return;
    }

    let resolvedDestination: string | null = null;
    if (payoutChannel === "mpesa" || payoutChannel === "airtel_money") {
      resolvedDestination = normalizeKenyanPhone(destinationInput);
      if (!resolvedDestination) {
        setError(
          payoutChannel === "airtel_money"
            ? "Enter a valid Kenyan Airtel Money number (e.g. 254731234567 or 0731234567)."
            : "Enter a valid Kenyan M-Pesa number (e.g. 254712345678 or 0712345678)."
        );
        return;
      }
    } else if (cardBankMode === "bank") {
      const resolvedBank =
        bankName === "Other Bank" ? customBankName.trim() : bankName;
      const trimmedHolder = accountHolder.trim();
      const trimmedAcct = accountNumber.trim();
      if (resolvedBank.length < 2) {
        setError("Enter your bank name.");
        return;
      }
      if (trimmedHolder.length < 2) {
        setError("Enter the account holder's full name.");
        return;
      }
      if (trimmedAcct.length < 5) {
        setError("Enter a valid bank account number (at least 5 characters).");
        return;
      }
      resolvedDestination = `${resolvedBank} · ${trimmedAcct} (${trimmedHolder})`;
    } else {
      const trimmedHolder = accountHolder.trim();
      const cardDigits = debitCardNumber.replace(/\D/g, "");
      if (trimmedHolder.length < 2) {
        setError("Enter the cardholder's full name.");
        return;
      }
      if (cardDigits.length < 13 || cardDigits.length > 19) {
        setError("Enter a valid 13–19 digit debit/prepaid card number.");
        return;
      }
      resolvedDestination = `Card **** ${cardDigits.slice(-4)} (${trimmedHolder})`;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: parsedAmount,
          payout_channel: payoutChannel,
          payout_destination: resolvedDestination,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        withdrawn?: number;
        fee?: number;
        net_sent?: number;
        new_balance?: number;
        payout_channel?: PayoutChannel;
        payout_destination?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? "Withdrawal request failed.");
      }

      const newBalance = Number(data.new_balance ?? walletBalance - parsedAmount);
      const netSent = Number(data.net_sent ?? netReceive);
      const withdrawnAmount = Number(data.withdrawn ?? parsedAmount);
      const finalChannel = data.payout_channel ?? payoutChannel;
      const finalDestination = data.payout_destination ?? resolvedDestination;

      onSuccess({
        newBalance,
        netSent,
        payoutChannel: finalChannel,
        payoutDestination: finalDestination,
        transaction: {
          id: `wd-${Date.now()}`,
          user_id: null,
          order_id: null,
          type: "withdrawal",
          amount: withdrawnAmount,
          status: "completed",
          payout_channel: finalChannel,
          payout_destination: finalDestination,
          created_at: new Date().toISOString(),
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process withdrawal.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="withdraw-modal-title"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl border border-teal-950/60 bg-[#090D16] p-5 shadow-2xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="withdraw-modal-title"
              className="text-base font-bold text-white"
            >
              Withdraw Funds
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Available balance:{" "}
              <strong className="font-mono text-[#00C853]">{formatKes(walletBalance)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-neutral-800 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              {isRefundOnly ? "Original Payment Method (Refund)" : "Select Payout Method"}
            </p>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setPayoutChannel("mpesa");
                  setDestinationInput(defaultPhone);
                }}
                className={`flex items-center gap-2 rounded-xl border px-2 py-2 text-left transition ${
                  payoutChannel === "mpesa"
                    ? "border-[#00C853] bg-black ring-1 ring-[#00C853]/30"
                    : "border-neutral-800 bg-black hover:border-neutral-700"
                }`}
              >
                <MpesaIcon />
                <span className="min-w-0">
                  <span className="block truncate text-[11px] font-bold text-white">
                    M-Pesa
                  </span>
                  <span className="block truncate text-[10px] text-[#00C853]">
                    KES 50 fee
                  </span>
                </span>
              </button>

              {!isRefundOnly && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setPayoutChannel("airtel_money");
                      setDestinationInput("");
                    }}
                    className={`flex items-center gap-2 rounded-xl border px-2 py-2 text-left transition ${
                      payoutChannel === "airtel_money"
                        ? "border-[#FF3B30] bg-black ring-1 ring-[#FF3B30]/30"
                        : "border-neutral-800 bg-black hover:border-neutral-700"
                    }`}
                  >
                    <AirtelMoneyIcon />
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-bold text-white">
                        Airtel
                      </span>
                      <span className="block truncate text-[10px] text-slate-400">
                        Mobile
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPayoutChannel("card_bank");
                      setDestinationInput("");
                    }}
                    className={`flex items-center gap-2 rounded-xl border px-2 py-2 text-left transition ${
                      payoutChannel === "card_bank"
                        ? "border-[#14B8A6] bg-black ring-1 ring-[#14B8A6]/30"
                        : "border-neutral-800 bg-black hover:border-neutral-700"
                    }`}
                  >
                    <CardsIcon />
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-bold text-white">
                        Card/Bank
                      </span>
                      <span className="block truncate text-[10px] text-slate-400">
                        Account
                      </span>
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>

          {hasRefunds && (
            <div className="flex items-start gap-2 rounded-xl border border-[#14B8A6]/35 bg-[#14B8A6]/10 px-3 py-2 text-[11px] text-[#14B8A6]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Buyer refunds can only be withdrawn via the original mode of
                payment (M-Pesa).
              </span>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="withdraw-amount"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
              >
                Amount (KES)
              </label>
              <button
                type="button"
                onClick={() =>
                  setAmountInput(
                    maxAllowed >= MIN_WITHDRAWAL_KES
                      ? String(Math.floor(maxAllowed))
                      : ""
                  )
                }
                className="text-xs font-semibold text-[#00C853] hover:text-[#10B981]"
              >
                Max ({formatKes(maxAllowed)})
              </button>
            </div>
            <input
              id="withdraw-amount"
              type="number"
              min={MIN_WITHDRAWAL_KES}
              max={MAX_WITHDRAWAL_KES}
              step="1"
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="e.g. 1500"
              className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3 py-2.5 font-mono text-sm font-semibold text-white focus:border-[#00C853] focus:outline-none"
            />
          </div>

          {payoutChannel !== "card_bank" ? (
            <div>
              <label
                htmlFor="withdraw-destination"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
              >
                {payoutChannel === "mpesa"
                  ? "M-Pesa Phone Number"
                  : "Airtel Money Phone Number"}
              </label>
              <input
                id="withdraw-destination"
                type="tel"
                required
                value={destinationInput}
                onChange={(e) => setDestinationInput(e.target.value)}
                placeholder={
                  payoutChannel === "mpesa" ? "254712345678" : "254731234567"
                }
                className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3 py-2.5 font-mono text-sm text-white focus:border-[#00C853] focus:outline-none"
              />
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-neutral-800 bg-black p-3">
              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-neutral-900 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setCardBankMode("bank")}
                  className={`rounded-md py-1.5 transition ${
                    cardBankMode === "bank"
                      ? "bg-[#00C853] text-black font-bold"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Bank Account (PesaLink)
                </button>
                <button
                  type="button"
                  onClick={() => setCardBankMode("card")}
                  className={`rounded-md py-1.5 transition ${
                    cardBankMode === "card"
                      ? "bg-[#00C853] text-black font-bold"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Debit Card Payout
                </button>
              </div>

              {cardBankMode === "bank" ? (
                <>
                  <div>
                    <label
                      htmlFor="withdraw-bank"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      Bank Name
                    </label>
                    <select
                      id="withdraw-bank"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-neutral-800 bg-[#090D16] px-3 py-2 text-xs font-medium text-white outline-none focus:border-[#00C853]"
                    >
                      {BANK_OPTIONS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  {bankName === "Other Bank" && (
                    <div>
                      <label
                        htmlFor="withdraw-custom-bank"
                        className="block text-xs font-semibold text-slate-300"
                      >
                        Enter Bank Name
                      </label>
                      <input
                        id="withdraw-custom-bank"
                        type="text"
                        required
                        placeholder="e.g. DTB / Family Bank / International Bank"
                        value={customBankName}
                        onChange={(e) => setCustomBankName(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-neutral-800 bg-[#090D16] px-3 py-2 text-xs text-white outline-none focus:border-[#00C853]"
                      />
                    </div>
                  )}
                  <div>
                    <label
                      htmlFor="withdraw-holder"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      Account Holder Full Name
                    </label>
                    <input
                      id="withdraw-holder"
                      type="text"
                      required
                      placeholder="e.g. Jane Wanjiku Kamau"
                      value={accountHolder}
                      onChange={(e) => setAccountHolder(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-neutral-800 bg-[#090D16] px-3 py-2 text-xs text-white outline-none focus:border-[#00C853]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="withdraw-acct"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      Bank Account Number
                    </label>
                    <input
                      id="withdraw-acct"
                      type="text"
                      required
                      placeholder="e.g. 1102345678"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-neutral-800 bg-[#090D16] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#00C853]"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="withdraw-card-holder"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      Cardholder Full Name
                    </label>
                    <input
                      id="withdraw-card-holder"
                      type="text"
                      required
                      placeholder="e.g. Jane Wanjiku Kamau"
                      value={accountHolder}
                      onChange={(e) => setAccountHolder(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-neutral-800 bg-[#090D16] px-3 py-2 text-xs text-white outline-none focus:border-[#00C853]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="withdraw-card-number"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      Debit / Prepaid Card Number
                    </label>
                    <input
                      id="withdraw-card-number"
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={23}
                      placeholder="0000 0000 0000 0000"
                      value={debitCardNumber}
                      onChange={(e) => {
                        const digits = e.target.value
                          .replace(/\D/g, "")
                          .slice(0, 19);
                        setDebitCardNumber(
                          digits.match(/.{1,4}/g)?.join(" ") ?? ""
                        );
                      }}
                      className="mt-1 w-full rounded-lg border border-neutral-800 bg-[#090D16] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#00C853]"
                    />
                    <p className="mt-1 text-[10px] text-slate-400">
                      No CVC or expiry needed to receive payouts. Only the last
                      4 digits are saved.
                    </p>
                  </div>
                </>
              )}
            </div>
          )}

          <div className="space-y-1.5 rounded-xl border border-neutral-800 bg-black p-3 text-xs">
            <div className="flex items-center justify-between text-slate-400">
              <span>Withdrawal Amount</span>
              <span className="font-mono font-semibold text-white">
                {Number.isFinite(parsedAmount) && parsedAmount > 0
                  ? formatKes(parsedAmount)
                  : "KES 0"}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Kopo Kopo Outbound Fee</span>
              <span className="font-mono font-semibold text-[#FF3B30]">
                - {formatKes(KOPO_KOPO_OUTBOUND_FEE_KES)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-neutral-800 pt-1.5 text-sm font-bold text-white">
              <span>Net You Receive</span>
              <span className="font-mono text-[#00C853]">{formatKes(netReceive)}</span>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-[#FF3B30]/40 bg-[#FF3B30]/10 px-3 py-2 text-xs text-[#FF3B30]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-neutral-800 bg-black px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-neutral-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !validAmount}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#00C853] px-4 py-2.5 text-xs font-bold text-black shadow-xs hover:bg-[#10B981] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <ArrowDownToLine className="h-3.5 w-3.5" />
                  Send {netReceive > 0 ? formatKes(netReceive) : "Payout"}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
