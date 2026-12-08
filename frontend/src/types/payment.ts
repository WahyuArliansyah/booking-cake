// =============================================================
// TIPE DATA PEMBAYARAN — Sesuai backend payment.service & controller
// =============================================================

import type { OrderStatus, PaymentRecord } from "./order";

export type PaymentMethod = "bank" | "va" | "cash";
export type PaymentType = "dp" | "final";
export type AggregatePaymentStatus =
  | "unpaid"
  | "pending"
  | "partially_paid"
  | "paid"
  | "failed"
  | "refunded"
  | "partially_refunded";

export interface PaymentInstructions {
  is_simulation: boolean;
  label: string;
  bank_name?: string;
  account_number?: string;
  account_holder?: string;
  channel_name?: string;
  va_number?: string;
  amount: number;
  reference_number: string | null;
  steps: string[];
}

export interface OrderPaymentSummary {
  aggregate_payment_status: AggregatePaymentStatus;
  total_amount: number;
  dp_amount: number;
  remaining_amount: number;
  total_paid: number;
  outstanding_amount: number;
  dp_paid: boolean;
  final_paid: boolean;
}

export interface OrderPaymentData {
  order_id: string;
  order_number: string;
  order_status: OrderStatus;
  reservation_expires_at: string | null;
  is_reservation_expired: boolean;
  summary: OrderPaymentSummary;
  active_pending_payment: PaymentRecord | null;
  instructions: PaymentInstructions | null;
  payments: PaymentRecord[];
}

export interface InitiatePaymentResult {
  payment: PaymentRecord;
  instructions: PaymentInstructions | null;
  summary: OrderPaymentSummary;
}

export interface SimulatePaymentResult {
  payment: PaymentRecord;
  order_status: OrderStatus;
  summary: OrderPaymentSummary;
}
