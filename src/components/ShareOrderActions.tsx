"use client";

import { useState } from "react";
import { Check, MessageSquareText, Share2 } from "lucide-react";
import { formatKes, formatOrderNumber } from "@/lib/escrow";
import type { Order } from "@/lib/types";

interface ShareOrderActionsProps {
  order: Order;
  compact?: boolean;
}

export function ShareOrderActions({
  order,
  compact = false,
}: ShareOrderActionsProps) {
  const [copiedMsg, setCopiedMsg] = useState(false);

  function buildShareData() {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://payondrop.com";
    const url = `${origin}/p/${order.short_code}`;
    const orderNo = formatOrderNumber(order.short_code);
    const totalBuyer =
      Number(order.item_price) +
      Number(order.delivery_fee) +
      Number(order.gateway_fee) +
      Number(order.platform_fee);
    const message = [
      `PayOnDrop Escrow · Order ${orderNo}`,
      `Item: ${order.item_name}`,
      `Price: ${formatKes(order.item_price)} + Delivery: ${formatKes(
        order.delivery_fee
      )} (Total: ${formatKes(totalBuyer)})`,
      `Inspect first & pay safely on delivery: ${url}`,
    ].join("\n");

    return { url, orderNo, message };
  }

  async function handleCopyMessage() {
    const { message } = buildShareData();
    await navigator.clipboard.writeText(message);
    setCopiedMsg(true);
    setTimeout(() => setCopiedMsg(false), 2000);
  }

  async function handleNativeOrDmShare() {
    const { url, orderNo, message } = buildShareData();
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `PayOnDrop Order ${orderNo} · ${order.item_name}`,
          text: message,
          url,
        });
        return;
      } catch {
        // User cancelled or native share unsupported; fall back to clipboard copy
      }
    }
    await handleCopyMessage();
  }

  function openSocial(platform: "whatsapp" | "telegram" | "x" | "facebook") {
    const { url, message } = buildShareData();
    const encodedMsg = encodeURIComponent(message);
    const encodedUrl = encodeURIComponent(url);

    let target = "";
    if (platform === "whatsapp") {
      target = `https://wa.me/?text=${encodedMsg}`;
    } else if (platform === "telegram") {
      target = `https://t.me/share/url?url=${encodedUrl}&text=${encodedMsg}`;
    } else if (platform === "x") {
      target = `https://twitter.com/intent/tweet?text=${encodedMsg}`;
    } else {
      target = `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
    }

    window.open(target, "_blank", "noopener,noreferrer");
  }

  return (
    <div className={compact ? "pt-2" : "pt-3"}>
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        Share Order Details &amp; Link
      </p>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => openSocial("whatsapp")}
          className="inline-flex items-center gap-1 rounded-lg border border-[#25D366]/30 bg-[#25D366]/15 px-2.5 py-1.5 text-[11px] font-bold text-[#25D366] transition hover:bg-[#25D366]/25"
        >
          WhatsApp
        </button>

        <button
          type="button"
          onClick={() => openSocial("telegram")}
          className="inline-flex items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-400 transition hover:bg-sky-500/25"
        >
          Telegram
        </button>

        <button
          type="button"
          onClick={() => openSocial("x")}
          className="inline-flex items-center gap-1 rounded-lg border border-neutral-800 bg-black px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:border-neutral-700"
        >
          X
        </button>

        <button
          type="button"
          onClick={() => openSocial("facebook")}
          className="inline-flex items-center gap-1 rounded-lg border border-blue-500/30 bg-blue-500/15 px-2.5 py-1.5 text-[11px] font-bold text-blue-400 transition hover:bg-blue-500/25"
        >
          Facebook
        </button>

        <button
          type="button"
          onClick={handleNativeOrDmShare}
          className="inline-flex items-center gap-1 rounded-lg border border-pink-500/30 bg-pink-500/15 px-2.5 py-1.5 text-[11px] font-bold text-pink-400 transition hover:bg-pink-500/25"
          title="Share via Instagram, TikTok, SMS, or copy message"
        >
          <Share2 className="h-3 w-3" />
          IG / TikTok / Apps
        </button>

        <button
          type="button"
          onClick={handleCopyMessage}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          {copiedMsg ? (
            <>
              <Check className="h-3 w-3 text-emerald-600" />
              Copied Msg!
            </>
          ) : (
            <>
              <MessageSquareText className="h-3 w-3" />
              Copy Message
            </>
          )}
        </button>
      </div>
    </div>
  );
}
