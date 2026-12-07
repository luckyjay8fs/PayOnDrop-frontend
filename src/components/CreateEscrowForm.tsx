"use client";

import { useMemo, useState } from "react";
import { Check, Copy, ExternalLink, Loader2, PlusCircle } from "lucide-react";
import Link from "next/link";
import { calculateEscrowBreakdown, formatKes } from "@/lib/escrow";
import { createClient } from "@/lib/supabase/client";
import type { FeePayer, Order } from "@/lib/types";

interface CreateEscrowFormProps {
  sellerId: string;
  onOrderCreated: (order: Order) => void;
}

const FEE_PAYER_OPTIONS: { value: FeePayer; label: string; hint: string }[] = [
  { value: "buyer", label: "Buyer", hint: "Buyer covers 100%" },
  { value: "seller", label: "Seller", hint: "Deducted from payout" },
  { value: "split", label: "Split 50-50", hint: "Shared equally" },
];

export function CreateEscrowForm({
  onOrderCreated,
}: CreateEscrowFormProps) {
  const [itemName, setItemName] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [priceInput, setPriceInput] = useState("");
  const [deliveryInput, setDeliveryInput] = useState("200");
  const [feePayer, setFeePayer] = useState<FeePayer>("buyer");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [copied, setCopied] = useState(false);

  const priceKes = Number(priceInput) || 0;
  const deliveryFeeKes = Number(deliveryInput) || 0;

  const breakdown = useMemo(
    () => calculateEscrowBreakdown(priceKes, deliveryFeeKes),
    [priceKes, deliveryFeeKes]
  );

  function getEscrowUrl(shortCode: string) {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/p/${shortCode}`;
    }
    return `/p/${shortCode}`;
  }

  async function handleCopyLink(shortCode: string) {
    const url = getEscrowUrl(shortCode);
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!itemName.trim()) {
      setError("Please enter an item name.");
      return;
    }
    if (priceKes <= 0) {
      setError("Price must be greater than KES 0.");
      return;
    }
    if (deliveryFeeKes < 0) {
      setError("Delivery fee cannot be negative.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setError("Session expired. Please sign in again.");
        return;
      }

      const uploadedUrls: string[] = [];
      for (const file of imageFiles) {
        const ext = file.name.split(".").pop() ?? "jpg";
        const path = `${session.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from("item-images")
          .upload(path, file, { upsert: false });
        if (!uploadErr) {
          const { data: pub } = supabase.storage
            .from("item-images")
            .getPublicUrl(path);
          if (pub?.publicUrl) {
            uploadedUrls.push(pub.publicUrl);
          }
        }
      }

      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const response = await fetch(`${apiUrl}/api/orders/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          item_name: itemName.trim(),
          item_description: itemDescription.trim() || undefined,
          item_images: uploadedUrls,
          item_price: Math.round(priceKes),
          delivery_fee: Math.round(deliveryFeeKes),
          fee_payer: feePayer,
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        order?: Order;
      };

      if (!response.ok || !payload.order) {
        setError(payload.error ?? "Failed to create escrow link.");
        return;
      }

      const insertedOrder = payload.order;

      setCreatedOrder(insertedOrder);
      onOrderCreated(insertedOrder);
      setItemName("");
      setItemDescription("");
      setImageFiles([]);
      setPriceInput("");
      setDeliveryInput("200");
      setCopied(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unexpected error creating link."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900 sm:text-lg">
            Create Escrow Link
          </h2>
          <p className="text-xs text-slate-500">
            Generate a pay-on-delivery link to share on any social platform or chat.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="item_name"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Item Name
          </label>
          <input
            id="item_name"
            type="text"
            required
            placeholder="e.g. Nike Air Force 1 (Size 42)"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="price_kes"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Price (KES)
            </label>
            <input
              id="price_kes"
              type="number"
              inputMode="numeric"
              min={1}
              required
              placeholder="2500"
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="delivery_fee_kes"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Delivery Fee (KES)
            </label>
            <input
              id="delivery_fee_kes"
              type="number"
              inputMode="numeric"
              min={0}
              required
              placeholder="200"
              value={deliveryInput}
              onChange={(e) => setDeliveryInput(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Who Pays the 0.8% PayOnDrop Fee?{" "}
            <span className="font-normal lowercase text-slate-400">
              (free &le; KES 499)
            </span>
          </span>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {FEE_PAYER_OPTIONS.map((option) => {
              const active = feePayer === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFeePayer(option.value)}
                  className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition ${
                    active
                      ? "border-emerald-600 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-600"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span className="text-xs font-bold">{option.label}</span>
                  <span className="mt-0.5 text-[10px] opacity-75">
                    {option.hint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="item_description"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Item Description &amp; Photos (Optional)
          </label>
          <input
            id="item_description"
            type="text"
            maxLength={240}
            placeholder="Color, size, condition..."
            value={itemDescription}
            onChange={(e) => setItemDescription(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
          />
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(e) =>
              setImageFiles(Array.from(e.target.files ?? []).slice(0, 4))
            }
            className="mt-2 block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
          <div className="flex items-center justify-between text-slate-600">
            <span>Kopo Kopo Gateway Fee (0.55%, max KES 200)</span>
            <span className="font-semibold text-slate-900">
              {priceKes > 0 ? formatKes(breakdown.gatewayFeeKes) : "KES 0"}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-slate-600">
            <span>PayOnDrop Platform Fee (free &le; KES 499; 0.8% above)</span>
            <span className="font-semibold text-slate-900">
              {priceKes > 0 ? formatKes(breakdown.platformFeeKes) : "KES 0"}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-slate-600">
            <span>Buyer Pays via M-Pesa</span>
            <span className="font-bold text-slate-900">
              {priceKes > 0 ? formatKes(breakdown.buyerTotalKes) : "KES 0"}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between border-t border-slate-200 pt-1.5 text-slate-600">
            <span>Your Wallet Credit on Delivery</span>
            <span className="font-bold text-emerald-700">
              {priceKes > 0 ? formatKes(breakdown.sellerPayoutKes) : "KES 0"}
            </span>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <PlusCircle className="h-4 w-4" />
          )}
          Generate Escrow Link
        </button>
      </form>

      {createdOrder && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                Escrow Link Ready
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">
                {createdOrder.item_name} &middot;{" "}
                {formatKes(
                  Number(createdOrder.item_price) +
                    Number(createdOrder.delivery_fee) +
                    Number(createdOrder.gateway_fee)
                )}
              </p>
              <p className="mt-0.5 font-mono text-xs text-emerald-700">
                p/{createdOrder.short_code}
              </p>
            </div>
            <Link
              href={`/p/${createdOrder.short_code}`}
              target="_blank"
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            >
              Preview
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => handleCopyLink(createdOrder.short_code)}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                Link copied! Share it anywhere.
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy Link (p/{createdOrder.short_code})
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
