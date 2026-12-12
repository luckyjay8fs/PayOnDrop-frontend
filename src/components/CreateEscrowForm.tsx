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
  clampDeliveryWindowHours,
  DELIVERY_WINDOW_PRESETS,
  formatDeliveryDuration,
  formatKes,
  formatOrderNumber,
  getGracePeriodHours,
} from "@/lib/escrow";
import { createClient } from "@/lib/supabase/client";
import type { Order, OrderItem } from "@/lib/types";
import { ShareOrderActions } from "./ShareOrderActions";
import { ItemPhotoPicker } from "./ItemPhotoPicker";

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
  const [deliveryWindowHours, setDeliveryWindowHours] = useState<number>(48);
  const [isCustomWindow, setIsCustomWindow] = useState(false);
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
    const batchFolder = `order-${Date.now()}`;
    const results = await Promise.all(
      files.map(async (file, index) => {
        const ext = file.name.split(".").pop() ?? "webp";
        const path = `${userId}/${batchFolder}/${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from("item-images")
          .upload(path, file, {
            upsert: false,
            cacheControl: "31536000",
            contentType: file.type || "image/webp",
          });
        if (uploadErr) return null;
        const { data: pub } = supabase.storage
          .from("item-images")
          .getPublicUrl(path);
        return pub?.publicUrl ?? null;
      })
    );
    return results.filter((url): url is string => Boolean(url));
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
          delivery_window_hours: deliveryWindowHours,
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
          delivery_window_hours: deliveryWindowHours,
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
      setDeliveryWindowHours(48);
      setIsCustomWindow(false);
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
    <section className="rounded-2xl border border-teal-950/60 bg-[#090D16] p-4 sm:p-5">
      <div id="create-escrow-form" className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#00C853]/15 text-[#00C853]">
          <PlusCircle className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-base font-bold text-white">
            Create Payment Link
          </h2>
          <p className="text-xs text-slate-400">
            Generate a pay-on-delivery link to share on WhatsApp, Instagram,
            or any chat.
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
      <div className="mt-4 grid grid-cols-2 rounded-xl border border-neutral-800 bg-black p-1">
        <button
          type="button"
          onClick={() => {
            setEntryMode("single");
            setError(null);
          }}
          className={`rounded-lg py-2 text-xs font-bold transition ${
            entryMode === "single"
              ? "bg-[#00C853] text-black"
              : "text-slate-400 hover:text-white"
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
              ? "bg-[#00C853] text-black"
              : "text-slate-400 hover:text-white"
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
                className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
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
                className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="price_kes"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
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
                  className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 font-mono text-sm text-white outline-none transition focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="delivery_fee_kes"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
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
                  className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 font-mono text-sm text-white outline-none transition focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
                Visible Item Photos <span className="text-[#FF3B30]">*</span>
              </label>
              <div className="mt-2">
                <ItemPhotoPicker
                  files={imageFiles}
                  onChange={setImageFiles}
                  maxFiles={4}
                  helperText="Upload or snap at least 1 clear photo of the actual item (max 4). Required for buyer inspection and prohibited-items compliance."
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="item_description"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
              >
                Photo &amp; Item Description{" "}
                <span className="font-normal lowercase text-slate-500">
                  (optional)
                </span>
              </label>
              <textarea
                id="item_description"
                rows={2}
                maxLength={240}
                placeholder="Describe what's in the photo(s): color, size, condition, accessories..."
                value={itemDescription}
                onChange={(e) => setItemDescription(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
              />
            </div>
          </>
        ) : (
          <div className="space-y-3">
            {draftItems.map((item, idx) => (
              <div
                key={item.id}
                className="space-y-2.5 rounded-xl border border-neutral-800 bg-black/70 p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-400">
                    Item #{idx + 1}
                  </span>
                  {draftItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeDraftItem(item.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF3B30] hover:text-rose-400"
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
                    className="rounded-xl border border-neutral-800 bg-[#090D16] px-3 py-2 text-sm text-white outline-none focus:border-[#00C853] sm:col-span-2"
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
                    className="rounded-xl border border-neutral-800 bg-[#090D16] px-3 py-2 font-mono text-sm text-white outline-none focus:border-[#00C853]"
                  />
                </div>

                <label className="block text-[11px] font-medium text-slate-400">
                  Item photo(s){idx === 0 ? " (at least 1 order photo required)" : ""}
                </label>
                <ItemPhotoPicker
                  files={item.files}
                  onChange={(nextFiles) =>
                    updateDraftItem(item.id, { files: nextFiles })
                  }
                  maxFiles={3}
                />

                <input
                  type="text"
                  maxLength={240}
                  placeholder="Optional: describe the item in the photo(s) (color, size, material...)"
                  value={item.description}
                  onChange={(e) =>
                    updateDraftItem(item.id, { description: e.target.value })
                  }
                  className="w-full rounded-xl border border-neutral-800 bg-[#090D16] px-3 py-2 text-xs text-white outline-none focus:border-[#00C853]"
                />
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                setDraftItems((prev) => [...prev, createDraftItem()])
              }
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#00C853]/40 bg-[#00C853]/10 py-2 text-xs font-bold text-[#00C853] hover:bg-[#00C853]/20"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Another Item
            </button>

            <div>
              <label
                htmlFor="multi_delivery_fee"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
              >
                Non-Refundable Delivery Fee (KES)
              </label>
              <input
                id="multi_delivery_fee"
                type="number"
                min={0}
                required
                placeholder="200"
                value={deliveryInput}
                onChange={(e) => setDeliveryInput(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 font-mono text-sm text-white outline-none transition focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
              />
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="delivery-window-hours"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400"
          >
            Estimated Delivery Window (2h min – 2 weeks max)
          </label>
          <select
            id="delivery-window-hours"
            value={isCustomWindow ? "custom" : String(deliveryWindowHours)}
            onChange={(e) => {
              if (e.target.value === "custom") {
                setIsCustomWindow(true);
              } else {
                setIsCustomWindow(false);
                setDeliveryWindowHours(Number(e.target.value));
              }
            }}
            className="w-full min-h-[48px] rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#00C853]"
          >
            {DELIVERY_WINDOW_PRESETS.map((preset) => (
              <option key={preset.hours} value={preset.hours}>
                {preset.label}
              </option>
            ))}
            <option value="custom">Custom Hours (2 – 336h)</option>
          </select>
          {isCustomWindow && (
            <div className="mt-2 flex items-center gap-2">
              <input
                type="number"
                min={2}
                max={336}
                step={1}
                value={deliveryWindowHours}
                onChange={(e) =>
                  setDeliveryWindowHours(
                    clampDeliveryWindowHours(Number(e.target.value) || 2)
                  )
                }
                aria-label="Custom delivery window in hours"
                className="w-32 min-h-[48px] rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 font-mono text-sm text-white outline-none transition focus:border-[#00C853]"
              />
              <span className="text-xs text-slate-400">
                hours (2h min – 336h / 2 weeks max)
              </span>
            </div>
          )}
          <p className="mt-1.5 text-[11px] text-slate-400">
            Timer starts when you mark the order as dispatched (
            <strong className="text-slate-200">
              {formatDeliveryDuration(deliveryWindowHours)}
            </strong>
            ). If reported undelivered, a{" "}
            <strong className="text-slate-200">
              {getGracePeriodHours(deliveryWindowHours)}-hour grace period
            </strong>{" "}
            applies.
          </p>
        </div>

        <div className="rounded-xl border border-neutral-800 bg-black/70 p-3.5 text-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span>
              Items Grand Total{" "}
              {entryMode === "multi" ? `(${draftItems.length} items)` : ""}
            </span>
            <span className="font-mono font-semibold text-white">
              {itemsTotalKes > 0 ? formatKes(itemsTotalKes) : "KES 0"}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-slate-400">
            <span>Kopo Kopo Gateway Fee (0.55%, max KES 200)</span>
            <span className="font-mono font-semibold text-white">
              {itemsTotalKes > 0 ? formatKes(breakdown.gatewayFeeKes) : "KES 0"}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-slate-400">
            <span>PayOnDrop Protection Fee (0.8% over KES 499)</span>
            <span className="font-mono font-semibold text-white">
              {itemsTotalKes > 0 ? formatKes(breakdown.platformFeeKes) : "KES 0"}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-slate-400">
            <span>Total Buyer Pays at Checkout</span>
            <span className="font-mono font-bold text-white">
              {itemsTotalKes > 0 ? formatKes(breakdown.buyerTotalKes) : "KES 0"}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between border-t border-neutral-800 pt-1.5 text-slate-400">
            <span>Your Wallet Credit on Delivery</span>
            <span className="font-mono font-bold text-[#00C853]">
              {itemsTotalKes > 0 ? formatKes(breakdown.sellerPayoutKes) : "KES 0"}
            </span>
          </div>
        </div>

        <label className="flex items-start gap-2.5 rounded-xl border border-neutral-800 bg-black/70 p-3 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={complianceAttested}
            onChange={(e) => setComplianceAttested(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-neutral-700 bg-black text-[#00C853] focus:ring-[#00C853]"
          />
          <span>
            I confirm the uploaded photo(s) accurately show the actual item(s)
            and comply with PayOnDrop&apos;s{" "}
            <Link
              href="/terms#prohibited"
              target="_blank"
              className="font-semibold text-[#00C853] underline"
            >
              Prohibited Items Policy
            </Link>{" "}
            (no illegal, counterfeit, stolen, or dangerous goods).
          </span>
        </label>

        {error && (
          <div className="rounded-xl border border-[#FF3B30]/40 bg-[#FF3B30]/10 px-3.5 py-2.5 text-xs font-medium text-[#FF3B30]">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00C853] px-4 py-3 text-sm font-extrabold text-black shadow-sm transition hover:bg-[#10B981] active:scale-[0.99] disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <PlusCircle className="h-4 w-4" />
          )}
          Generate Payment Link
        </button>
      </form>

      {createdOrder && (
        <div className="mt-4 rounded-xl border border-[#00C853]/40 bg-[#00C853]/10 p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-[#00C853]">
                Escrow Link Ready
              </p>
              <p className="mt-0.5 text-sm font-semibold text-white">
                {createdOrder.item_name} &middot;{" "}
                {formatKes(
                  Number(createdOrder.item_price) +
                    Number(createdOrder.delivery_fee) +
                    Number(createdOrder.gateway_fee) +
                    Number(createdOrder.platform_fee)
                )}
              </p>
              <p className="mt-0.5 font-mono text-xs text-[#14B8A6]">
                p/{createdOrder.short_code}
              </p>
            </div>
            <Link
              href={`/p/${createdOrder.short_code}`}
              target="_blank"
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-800 bg-black px-2.5 py-1.5 text-xs font-semibold text-white hover:border-neutral-700"
            >
              Preview
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => handleCopyLink(createdOrder.short_code)}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[#00C853] px-3 py-2 text-xs font-bold text-black transition hover:bg-[#10B981]"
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
