// =============================================================
// TIPE DATA TRANSAKSI & PESANAN — Sesuai backend order.controller
// =============================================================

export type OrderType = "ready_stock" | "preorder" | "custom";

export type OrderStatus =
  | "pending_payment"
  | "pending_confirmation"
  | "confirmed"
  | "in_progress"
  | "ready_for_pickup"
  | "completed"
  | "cancelled";

export type PaymentStatus =
  | "unpaid"
  | "pending"
  | "partially_paid"
  | "paid"
  | "failed"
  | "refunded"
  | "partially_refunded";

export type CustomApprovalStatus = "pending" | "approved" | "rejected" | "revision";

export interface VariantSnapshot {
  variant_name?: string;
  size?: string | null;
  flavor?: string | null;
  additional_price?: number;
  size_request?: string;
  flavor_request?: string;
}

export interface CustomRequest {
  id: string;
  order_item_id: string;
  design_description: string;
  flavor_request: string;
  size_request: string;
  reference_image_url: string | null;
  proposed_price: number | null;
  estimated_completion_at: string | null;
  approval_status: CustomApprovalStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  order_type: OrderType;
  product_name_snapshot: string;
  variant_snapshot: VariantSnapshot | null;
  quantity: number;
  unit_price: number;
  subtotal: number;
  item_notes: string | null;
  custom_requests?: CustomRequest[] | CustomRequest | null;
}

export interface PaymentRecord {
  id: string;
  payment_type: "dp" | "final";
  payment_method: "bank" | "va" | "cash" | string;
  amount: number;
  payment_status: PaymentStatus;
  reference_number: string | null;
  verified_by?: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface OrderStatusHistory {
  id: string;
  old_status: OrderStatus | null;
  new_status: OrderStatus;
  changed_by: string | null;
  notes: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id: string;
  production_slot_id: string | null;
  pickup_date: string;
  pickup_time: string;
  notes: string | null;
  subtotal: number;
  total_amount: number;
  dp_amount: number;
  remaining_amount: number;
  order_status: OrderStatus;
  reservation_expires_at: string | null;
  confirmed_by: string | null;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
  order_items?: OrderItem[];
  payments?: PaymentRecord[];
  order_status_history?: OrderStatusHistory[];
}

export interface StandardOrderItemPayload {
  product_id: string;
  variant_id: string;
  order_type: "ready_stock" | "preorder";
  quantity: number;
  item_notes?: string;
}

export interface CreateStandardOrderPayload {
  items: StandardOrderItemPayload[];
  production_slot_id?: string;
  pickup_date?: string;
  pickup_time?: string;
  notes?: string;
}

export interface CreateCustomCakePayload {
  design_description: string;
  flavor_request: string;
  size_request: string;
  quantity: number;
  reference_image_url?: string | null;
  production_slot_id?: string;
  pickup_date?: string;
  pickup_time?: string;
  notes?: string;
}

export interface ReviseCustomCakePayload {
  design_description: string;
  flavor_request: string;
  size_request: string;
  quantity: number;
  reference_image_url?: string | null;
  notes?: string;
}

export interface CustomReferenceUploadResult {
  path: string;
  url: string;
}
