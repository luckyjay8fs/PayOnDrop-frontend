import type { EscrowBreakdown, OrderStatus } from "./types";

export function calculatePlatformFee(itemPriceKes: number): number {
  if (itemPriceKes <= 499) {
    return 0;
  }
  return Math.round(itemPriceKes * 0.008);
}

export function calculateKopoKopoCollectionFee(subtotalKes: number): number {
  if (subtotalKes <= 500) {
    return 0;
  }
  if (subtotalKes < 36365) {
    return Math.ceil(subtotalKes * 0.0055);
  }
  return 200;
}

export function calculateEscrowBreakdown(
  itemPriceKes: number,
  deliveryFeeKes: number
): EscrowBreakdown {
  const safePrice = Math.max(0, Math.round(itemPriceKes));
  const safeDelivery = Math.max(0, Math.round(deliveryFeeKes));
  const subtotalKes = safePrice + safeDelivery;
  const gatewayFeeKes = calculateKopoKopoCollectionFee(subtotalKes);
  const platformFeeKes = calculatePlatformFee(safePrice);

  return {
    subtotalKes,
    gatewayFeeKes,
    platformFeeKes,
    buyerTotalKes: safePrice + safeDelivery + gatewayFeeKes + platformFeeKes,
    sellerPayoutKes: subtotalKes,
  };
}

const SHORT_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function generateShortCode(length = 6): string {
  let code = "";
  for (let i = 0; i < length; i += 1) {
    const idx = Math.floor(Math.random() * SHORT_CODE_ALPHABET.length);
    code += SHORT_CODE_ALPHABET[idx];
  }
  return code;
}

export function normalizeKenyanPhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-()]/g, "").replace(/^\+/, "");

  let normalized = digits;
  if (/^0[71]\d{8}$/.test(digits)) {
    normalized = `254${digits.slice(1)}`;
  } else if (/^[71]\d{8}$/.test(digits)) {
    normalized = `254${digits}`;
  }

  if (!/^254[71]\d{8}$/.test(normalized)) {
    return null;
  }
  return normalized;
}

export function formatKes(amount: number): string {
  return `KES ${Math.round(amount).toLocaleString("en-KE")}`;
}

export function formatOrderNumber(shortCode: string): string {
  return `POD-${shortCode.trim().toUpperCase()}`;
}

export function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString("en-KE", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Africa/Nairobi",
  });
}

export function formatCountdown(targetMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const hours = Math.floor(diffSec / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return `${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; description: string; badgeClass: string; dotClass: string }
> = {
  requested: {
    label: "Requested",
    description: "Order requested. Waiting for escrow link.",
    badgeClass: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
    dotClass: "bg-slate-400",
  },
  link_sent: {
    label: "Link Sent",
    description: "Link shared. Waiting for buyer Kopo Kopo M-Pesa deposit.",
    badgeClass: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
    dotClass: "bg-slate-400",
  },
  paid_held: {
    label: "Paid & Held",
    description: "Funds secured in escrow. Ready to dispatch order.",
    badgeClass: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
    dotClass: "bg-amber-500",
  },
  dispatched: {
    label: "Dispatched",
    description: "Order dispatched via seller's chosen delivery method. Waiting for PIN verification.",
    badgeClass: "bg-sky-50 text-sky-800 ring-1 ring-sky-200",
    dotClass: "bg-sky-500",
  },
  completed: {
    label: "Completed",
    description: "PIN verified & funds credited to seller wallet.",
    badgeClass: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
    dotClass: "bg-emerald-500",
  },
  rejected: {
    label: "Rejected",
    description: "Rejected on delivery. Item price refunded & delivery compensated.",
    badgeClass: "bg-rose-50 text-rose-800 ring-1 ring-rose-200",
    dotClass: "bg-rose-500",
  },
  replacement_pending: {
    label: "Replacement Pending",
    description: "Buyer requested replacement; awaiting new delivery fee payment.",
    badgeClass: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
    dotClass: "bg-amber-500",
  },
  not_received: {
    label: "Order Not Delivered",
    description: "Buyer reported order not delivered. 12h grace period active.",
    badgeClass: "bg-orange-50 text-orange-800 ring-1 ring-orange-200",
    dotClass: "bg-orange-500",
  },
  refunded: {
    label: "Refunded",
    description: "Escrow funds refunded to buyer.",
    badgeClass: "bg-purple-50 text-purple-800 ring-1 ring-purple-200",
    dotClass: "bg-purple-500",
  },
  expired: {
    label: "Expired",
    description: "Escrow link expired before payment.",
    badgeClass: "bg-slate-100 text-slate-500 ring-1 ring-slate-200",
    dotClass: "bg-slate-400",
  },
};
