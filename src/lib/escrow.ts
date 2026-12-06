import type { EscrowBreakdown, FeePayer, OrderStatus } from "./types";

export const PAYONDROP_FEE_RATE = 0.008;
export const PAYONDROP_FREE_THRESHOLD_KES = 1059;

export function calculatePlatformFee(orderAmountKes: number): number {
  if (orderAmountKes <= PAYONDROP_FREE_THRESHOLD_KES) {
    return 0;
  }
  // 0.8% for orders strictly over KES 1,059, rounded to nearest shilling
  return Math.round(orderAmountKes * PAYONDROP_FEE_RATE);
}

/**
 * Calculates the PayOnDrop platform fee (free up to KES 1,059; 0.8% above)
 * and splits it according to who pays: buyer, seller, or 50-50 split.
 */
export function calculateEscrowBreakdown(
  priceKes: number,
  deliveryFeeKes: number,
  feePayer: FeePayer
): EscrowBreakdown {
  const safePrice = Math.max(0, Math.round(priceKes));
  const safeDelivery = Math.max(0, Math.round(deliveryFeeKes));
  const subtotalKes = safePrice + safeDelivery;

  const payondropFeeKes = calculatePlatformFee(subtotalKes);

  let buyerFeeKes = 0;
  let sellerFeeKes = 0;

  if (feePayer === "buyer") {
    buyerFeeKes = payondropFeeKes;
  } else if (feePayer === "seller") {
    sellerFeeKes = payondropFeeKes;
  } else {
    buyerFeeKes = Math.ceil(payondropFeeKes / 2);
    sellerFeeKes = payondropFeeKes - buyerFeeKes;
  }

  return {
    subtotalKes,
    payondropFeeKes,
    buyerFeeKes,
    sellerFeeKes,
    buyerTotalKes: subtotalKes + buyerFeeKes,
    sellerPayoutKes: Math.max(0, subtotalKes - sellerFeeKes),
  };
}

const SHORT_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/**
 * Generates a short, URL-friendly code (e.g. "8492a") for /p/[short_code] links.
 */
export function generateShortCode(length = 5): string {
  let code = "";
  for (let i = 0; i < length; i += 1) {
    const idx = Math.floor(Math.random() * SHORT_CODE_ALPHABET.length);
    code += SHORT_CODE_ALPHABET[idx];
  }
  return code;
}

/**
 * Normalizes Kenyan mobile numbers (07..., 01..., +2547..., 2547...) to 254XXXXXXXXX.
 * Returns null if the input cannot be normalized to a valid Kenyan mobile number.
 */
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

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; description: string; badgeClass: string; dotClass: string }
> = {
  created: {
    label: "Awaiting Payment",
    description: "Link shared. Waiting for buyer M-Pesa deposit.",
    badgeClass: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
    dotClass: "bg-slate-400",
  },
  paid_held: {
    label: "Paid & Held",
    description: "Funds secured in escrow. Ready to dispatch rider.",
    badgeClass: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
    dotClass: "bg-amber-500",
  },
  dispatched: {
    label: "Dispatched",
    description: "Rider on the way. Waiting for buyer confirmation.",
    badgeClass: "bg-sky-50 text-sky-800 ring-1 ring-sky-200",
    dotClass: "bg-sky-500",
  },
  completed: {
    label: "Completed",
    description: "Delivery confirmed & funds released to seller.",
    badgeClass: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
    dotClass: "bg-emerald-500",
  },
  rejected: {
    label: "Rejected",
    description: "Item rejected at gate. Escrow refund initiated.",
    badgeClass: "bg-rose-50 text-rose-800 ring-1 ring-rose-200",
    dotClass: "bg-rose-500",
  },
  disputed: {
    label: "Disputed",
    description: "Buyer raised a dispute. Under manual admin review.",
    badgeClass: "bg-orange-50 text-orange-800 ring-1 ring-orange-200",
    dotClass: "bg-orange-500",
  },
  refunded: {
    label: "Refunded",
    description: "Escrow funds refunded to buyer.",
    badgeClass: "bg-purple-50 text-purple-800 ring-1 ring-purple-200",
    dotClass: "bg-purple-500",
  },
};
