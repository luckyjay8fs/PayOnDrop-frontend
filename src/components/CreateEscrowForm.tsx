"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Plus,
  PlusCircle,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import {
  calculateEscrowBreakdown,
  formatKes,
  formatOrderNumber,
} from "@/lib/escrow";
import { createClient } from "@/lib/supabase/client";
import type { Order, OrderItem } from "@/lib/types";
import { ShareOrderActions } from "./ShareOrderActions";

interface CreateEscrowFormProps {
  sellerId: string;
  onOrderCreated: (order: Order) => void;
  prefillOrder?: Order | null;
  onClearPrefill?: () => void;
}

interface DraftItem {
  id: string;
  name: string;
  priceInput: string;
  description: string;
  files: File[];
}

function createDraftItem(): DraftItem {
  return {
    id: Math.random().toString(36).slice(2, 9),
    name: "",
    priceInput: "",
    description: "",
    files: [],
  };
}

export function CreateEscrowForm({
  onOrderCreated,
  prefillOrder,
  onClearPrefill,
}: CreateEscrowFormProps) {
  const [entryMode, setEntryMode] = useState<"single" | "multi">("single");

  // Single-item state
  const [itemName, setItemName] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [priceInput, setPriceInput] = useState("");

  // Multi-item state
  const [draftItems, setDraftItems] = useState<DraftItem[]>(() => [
    createDraftItem(),
    createDraftItem(),
  ]);

  const [deliveryInput, setDeliveryInput] = useState("200");
  const [complianceAttested, setComplianceAttested] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!prefillOrder) return;
    setEntryMode("single");
    setItemName(`${prefillOrder.item_name} (Replacement)`);
    setItemDescription(prefillOrder.item_description ?? "");
    setPriceInput(String(Math.round(Number(prefillOrder.item_price) || 0)));
    setDeliveryInput(
      String(Math.round(Number(prefillOrder.delivery_fee) || 200))
    );
    setCreatedOrder(null);
    setError(null);
  }, [prefillOrder]);

  const itemsTotalKes = useMemo(() => {
    if (entryMode === "single") {
      return Number(priceInput) || 0;
    }
    return draftItems.reduce(
      (sum, item) => sum + (Number(item.priceInput) || 0),
      0
    );
  }, [entryMode, priceInput, draftItems]);

  const deliveryFeeKes = Number(deliveryInput) || 0;

  const breakdown = useMemo(
    () => calculateEscrowBreakdown(itemsTotalKes, deliveryFeeKes),
    [itemsTotalKes, deliveryFeeKes]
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

  function updateDraftItem(id: string, patch: Partial<DraftItem>) {
    setDraftItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }

  function removeDraftItem(id: string) {
    setDraftItems((prev) =>
      prev.length > 1 ? prev.filter((item) => item.id !== id) : prev
    );
  }

  async function uploadImages(
    supabase: ReturnType<typeof createClient>,
    userId: string,
    files: File[]
  ): Promise<string[]> {
    const urls: string[] = [];
    for (const file of files) {
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from("item-images")
        .upload(path, file, { upsert: false });
      if (!uploadErr) {
        const { data: pub } = supabase.storage
          .from("item-images")
          .getPublicUrl(path);
        if (pub?.publicUrl) {
          urls.push(pub.publicUrl);
        }
      }
    }
    return urls;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (deliveryFeeKes < 0) {
      setError("Delivery fee cannot be negative.");
      return;
    }

    if (entryMode === "single") {
      if (!itemName.trim()) {
        setError("Please enter an item name.");
        return;
      }
      if (itemsTotalKes <= 0) {
        setError("Price must be greater than KES 0.");
        return;
      }
      const hasExistingPrefillPhotos =
        Boolean(prefillOrder?.item_images && prefillOrder.item_images.length > 0);
      if (imageFiles.length === 0 && !hasExistingPrefillPhotos) {
        setError(
          "Please upload at least 1 clear photo of the item before creating an escrow link."
        );
        return;
      }
    } else {
      for (let i = 0; i < draftItems.length; i += 1) {
        const d = draftItems[i];
        if (!d.name.trim()) {
          setError(`Please enter a name for Item #${i + 1}.`);
          return;
        }
        if ((Number(d.priceInput) || 0) <= 0) {
          setError(`Please enter a valid price for "${d.name.trim()}".`);
          return;
        }
      }
      if (!draftItems.some((d) => d.files.length > 0)) {
        setError(
          "Please upload at least 1 clear photo of the item(s) before creating an escrow link."
        );
        return;
      }
    }

    if (!complianceAttested) {
      setError(
        "Please confirm that the item(s) are accurately pictured and comply with PayOnDrop's Prohibited Items policy."
      );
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

      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

      let requestBody: Record<string, unknown>;

      if (entryMode === "single") {
        const uploadedUrls =
          imageFiles.length > 0
            ? await uploadImages(supabase, session.user.id, imageFiles)
            : (prefillOrder?.item_images ?? []);
        if (uploadedUrls.length === 0) {
          setError(
            "Photo upload failed or no visible item photo was attached. Please try uploading again."
          );
          return;
        }
        requestBody = {
          item_name: itemName.trim(),
          item_description: itemDescription.trim() || undefined,
          item_images: uploadedUrls,
          item_price: Math.round(itemsTotalKes),
          delivery_fee: Math.round(deliveryFeeKes),
          fee_payer: "buyer",
          compliance_attested: true,
        };
      } else {
        const items: OrderItem[] = [];
        for (const d of draftItems) {
          const urls = await uploadImages(supabase, session.user.id, d.files);
          items.push({
            name: d.name.trim(),
            price: Math.round(Number(d.priceInput)),
            description: d.description.trim() || undefined,
            images: urls,
          });
        }
        if (!items.some((it) => (it.images?.length ?? 0) > 0)) {
          setError(
            "Photo upload failed or no visible item photo was attached. Please try uploading again."
          );
          return;
        }
        requestBody = {
          items,
          delivery_fee: Math.round(deliveryFeeKes),
          fee_payer: "buyer",
          compliance_attested: true,
        };
      }

      const response = await fetch(`${apiUrl}/api/orders/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(requestBody),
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
      setDraftItems([createDraftItem(), createDraftItem()]);
      setDeliveryInput("200");
      setComplianceAttested(false);
      onClearPrefill?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create escrow link."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div id="create-escrow-form" className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
          <PlusCircle className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Create Escrow Link
          </h2>
          <p className="text-xs text-slate-500">
            Generate a pay-on-delivery link to share on any social platform or
            chat.
          </p>
        </div>
      </div>

      {prefillOrder && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <span>
            Creating replacement link for{" "}
            <strong className="font-mono">
              {formatOrderNumber(prefillOrder.short_code)}
            </strong>{" "}
            (new delivery fee + 0.8% protection fee apply).
          </span>
          <button
            type="button"
            onClick={onClearPrefill}
            className="shrink-0 font-semibold text-amber-800 hover:underline"
          >
            Clear
          </button>
        </div>
      )}

      {/* Single Item vs Multiple Items Tabs */}
      <div className="mt-4 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => {
            setEntryMode("single");
            setError(null);
          }}
          className={`rounded-lg py-2 text-xs font-bold transition ${
            entryMode === "single"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Single Item
        </button>
        <button
          type="button"
          onClick={() => {
            setEntryMode("multi");
            setError(null);
          }}
          className={`rounded-lg py-2 text-xs font-bold transition ${
            entryMode === "multi"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Multiple Items ({draftItems.length})
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {entryMode === "single" ? (
          <>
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
                maxLength={120}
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
                  min={1}
                  required
                  placeholder="3500"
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
              <label
                htmlFor="item_description"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Item Description &amp; Visible Photos{" "}
                <span className="text-rose-600">*</span>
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
              <p className="mt-1 text-[11px] text-slate-500">
                Upload at least 1 clear photo of the actual item (max 4).
                Required for buyer inspection and prohibited-items compliance.
              </p>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            {draftItems.map((item, idx) => (
              <div
                key={item.id}
                className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                    Item #{idx + 1}
                  </span>
                  {draftItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeDraftItem(item.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    maxLength={120}
                    placeholder="e.g. Dining Chair"
                    value={item.name}
                    onChange={(e) =>
                      updateDraftItem(item.id, { name: e.target.value })
                    }
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 sm:col-span-2"
                  />
                  <input
                    type="number"
                    min={1}
                    required
                    placeholder="Price (KES)"
                    value={item.priceInput}
                    onChange={(e) =>
                      updateDraftItem(item.id, { priceInput: e.target.value })
                    }
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
                  />
                </div>

                <input
                  type="text"
                  maxLength={240}
                  placeholder="Description (color, size, material...)"
                  value={item.description}
                  onChange={(e) =>
                    updateDraftItem(item.id, { description: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500"
                />

                <label className="block text-[11px] font-medium text-slate-600">
                  Item photo(s){idx === 0 ? " (at least 1 order photo required)" : ""}
                </label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) =>
                    updateDraftItem(item.id, {
                      files: Array.from(e.target.files ?? []).slice(0, 3),
                    })
                  }
                  className="block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-100"
                />
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                setDraftItems((prev) => [...prev, createDraftItem()])
              }
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Another Item
            </button>

            <div>
              <label
                htmlFor="multi_delivery_fee"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Combined Delivery Fee (KES)
              </label>
              <input
                id="multi_delivery_fee"
                type="number"
                min={0}
                required
                placeholder="200"
                value={deliveryInput}
                onChange={(e) => setDeliveryInput(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
          <div className="flex items-center justify-between text-slate-600">
            <span>
              Items Grand Total{" "}
              {entryMode === "multi" ? `(${draftItems.length} items)` : ""}
            </span>
            <span className="font-semibold text-slate-900">
              {itemsTotalKes > 0 ? formatKes(itemsTotalKes) : "KES 0"}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-slate-600">
            <span>Kopo Kopo Gateway Fee (0.55%, max KES 200)</span>
            <span className="font-semibold text-slate-900">
              {itemsTotalKes > 0 ? formatKes(breakdown.gatewayFeeKes) : "KES 0"}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-slate-600">
            <span>PayOnDrop Protection Fee (0.8% over KES 499)</span>
            <span className="font-semibold text-slate-900">
              {itemsTotalKes > 0 ? formatKes(breakdown.platformFeeKes) : "KES 0"}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-slate-600">
            <span>Buyer Pays via M-Pesa</span>
            <span className="font-bold text-slate-900">
              {itemsTotalKes > 0 ? formatKes(breakdown.buyerTotalKes) : "KES 0"}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between border-t border-slate-200 pt-1.5 text-slate-600">
            <span>Your Wallet Credit on Delivery</span>
            <span className="font-bold text-emerald-700">
              {itemsTotalKes > 0 ? formatKes(breakdown.sellerPayoutKes) : "KES 0"}
            </span>
          </div>
        </div>

        <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={complianceAttested}
            onChange={(e) => setComplianceAttested(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
          />
          <span>
            I confirm the uploaded photo(s) accurately show the actual item(s)
            and comply with PayOnDrop&apos;s{" "}
            <Link
              href="/terms#prohibited"
              target="_blank"
              className="font-semibold text-emerald-700 underline"
            >
              Prohibited Items Policy
            </Link>{" "}
            (no illegal, counterfeit, stolen, or dangerous goods).
          </span>
        </label>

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
                    Number(createdOrder.gateway_fee) +
                    Number(createdOrder.platform_fee)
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
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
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

          <ShareOrderActions order={createdOrder} />
        </div>
      )}
    </section>
  );
}
