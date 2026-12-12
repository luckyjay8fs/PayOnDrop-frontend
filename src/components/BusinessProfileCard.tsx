"use client";

import { useState } from "react";
import { Building2, CheckCircle2, ChevronDown, ChevronUp, Loader2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { SellerBusinessSummary } from "@/lib/types";
import { ItemPhotoPicker } from "./ItemPhotoPicker";

const BUSINESS_CATEGORIES = [
  "Hotel & Hospitality",
  "Food & Catering",
  "Retail & Fashion",
  "Electronics & Gadgets",
  "Health & Beauty",
  "Services & Repairs",
  "Individual / Occasional Seller",
] as const;

interface BusinessProfileCardProps {
  userId: string;
  initialBusiness: SellerBusinessSummary;
}

export function BusinessProfileCard({
  userId,
  initialBusiness,
}: BusinessProfileCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [businessName, setBusinessName] = useState(
    initialBusiness.business_name ?? ""
  );
  const [businessCategory, setBusinessCategory] = useState(
    initialBusiness.business_category ?? ""
  );
  const [businessDescription, setBusinessDescription] = useState(
    initialBusiness.business_description ?? ""
  );
  const [existingGallery, setExistingGallery] = useState<string[]>(
    Array.isArray(initialBusiness.business_gallery)
      ? initialBusiness.business_gallery
      : []
  );
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const hasSavedProfile = Boolean(
    businessName.trim() ||
      businessCategory.trim() ||
      businessDescription.trim() ||
      existingGallery.length > 0
  );

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    setSaving(true);

    try {
      const supabase = createClient();
      const results = await Promise.all(
        newFiles.map(async (file, index) => {
          const ext = file.name.split(".").pop() ?? "webp";
          const path = `${userId}/business/${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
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
      const uploadedUrls = results.filter((url): url is string => Boolean(url));

      const finalGallery = [...existingGallery, ...uploadedUrls].slice(0, 4);

      const { error: updateErr } = await supabase
        .from("profiles")
        .update({
          business_name: businessName.trim() || null,
          business_category: businessCategory.trim() || null,
          business_description: businessDescription.trim() || null,
          business_gallery: finalGallery,
        })
        .eq("id", userId);

      if (updateErr) {
        setError(updateErr.message);
        return;
      }

      setExistingGallery(finalGallery);
      setNewFiles([]);
      setSavedMsg(
        "Showcase saved! Buyers opening your links or emails will see these details."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save business showcase."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-teal-950/60 bg-[#090D16] p-4">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#14B8A6]/15 text-[#14B8A6]">
            <Building2 className="h-4 w-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-white">
                Business / Storefront Showcase
              </h2>
              <span className="rounded-full border border-neutral-800 bg-black px-2 py-0.5 text-[10px] font-semibold text-slate-400">
                Optional
              </span>
              {hasSavedProfile && (
                <span className="rounded-full bg-[#00C853]/15 px-2 py-0.5 text-[10px] font-bold text-[#00C853]">
                  Active
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              For hotels, restaurants, shops &amp; businesses — add your nature
              of business and menu/catalog thumbnails for buyer links &amp;
              emails.
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
        )}
      </button>

      {expanded && (
        <form onSubmit={handleSave} className="mt-4 space-y-3.5 border-t border-neutral-800 pt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="biz_name"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
              >
                Business / Brand Name
              </label>
              <input
                id="biz_name"
                type="text"
                maxLength={100}
                placeholder="e.g. Savanna Grill Hotel"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#00C853]"
              />
            </div>

            <div>
              <label
                htmlFor="biz_category"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
              >
                Nature of Business
              </label>
              <select
                id="biz_category"
                value={businessCategory}
                onChange={(e) => setBusinessCategory(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#00C853]"
              >
                <option value="">Select category (optional)</option>
                {BUSINESS_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="biz_desc"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
            >
              About / Service Details
            </label>
            <textarea
              id="biz_desc"
              rows={2}
              maxLength={240}
              placeholder="e.g. Fresh meals, room service & local deliveries across Nairobi."
              value={businessDescription}
              onChange={(e) => setBusinessDescription(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2 text-sm text-white outline-none focus:border-[#00C853]"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
              Menu / Storefront / Catalog Thumbnails (max 4)
            </label>

            {existingGallery.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {existingGallery.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className="relative h-16 w-16 overflow-hidden rounded-xl border border-neutral-800 bg-black"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`Business thumbnail ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setExistingGallery((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      aria-label={`Remove saved thumbnail ${idx + 1}`}
                      className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/80 text-white hover:bg-[#FF3B30]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {existingGallery.length < 4 && (
              <ItemPhotoPicker
                files={newFiles}
                onChange={setNewFiles}
                maxFiles={Math.max(1, 4 - existingGallery.length)}
                helperText="Optional: attach your menu, storefront, or catalog photos so buyers recognize your business immediately."
              />
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-[#FF3B30]/40 bg-[#FF3B30]/10 px-3 py-2 text-xs text-[#FF3B30]">
              {error}
            </div>
          )}

          {savedMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-[#00C853]/40 bg-[#00C853]/10 px-3 py-2 text-xs text-[#00C853]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{savedMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#14B8A6] px-4 py-2 text-xs font-bold text-black transition hover:bg-teal-400 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save Optional Showcase
          </button>
        </form>
      )}
    </section>
  );
}
