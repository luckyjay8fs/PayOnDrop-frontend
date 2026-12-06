export type FeePayer = "buyer" | "seller" | "split";

export type OrderStatus =
  | "created"
  | "paid_held"
  | "dispatched"
  | "completed"
  | "rejected"
  | "disputed"
  | "refunded";

export interface Order {
  id: string;
  short_code: string;
  seller_id: string;
  item_name: string;
  price_kes: number;
  delivery_fee_kes: number;
  fee_payer: FeePayer;
  payondrop_fee_kes: number;
  buyer_total_kes: number;
  seller_payout_kes: number;
  status: OrderStatus;
  buyer_phone: string | null;
  rider_phone: string | null;
  release_pin?: string | null;
  pin_attempts?: number;
  dispute_photo_url?: string | null;
  dispute_reason?: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderEvent {
  id: string;
  order_id: string;
  event_type: string;
  actor_role: string;
  actor_phone: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface PayoutLog {
  id: string;
  order_id: string;
  kind: "payout" | "webhook" | "refund";
  status: "queued" | "succeeded" | "failed";
  amount_kes: number;
  provider_ref: string | null;
  error_message: string | null;
  attempts: number;
  created_at: string;
  updated_at: string;
}

export interface EscrowBreakdown {
  subtotalKes: number;
  payondropFeeKes: number;
  buyerFeeKes: number;
  sellerFeeKes: number;
  buyerTotalKes: number;
  sellerPayoutKes: number;
}
