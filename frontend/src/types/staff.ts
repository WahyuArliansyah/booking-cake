// =============================================================
// TIPE DATA STAFF (CASHIER & OWNER)
// Sesuai respons backend: /orders/manage, /orders/manage/summary,
// /orders/:id/status, /payments/manage, /payments/:id/confirm-cash,
// dan /orders/release-expired
// =============================================================

import type {
    CustomApprovalStatus,
    CustomRequest,
    Order,
    OrderStatus,
    OrderType,
} from "./order";
import type { OrderPaymentSummary, PaymentMethod } from "./payment";

// ---------- Customer ----------

/** Ringkasan profil customer yang ditempel backend (attachCustomerProfiles). */
export interface CustomerProfileSummary {
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
}

// ---------- Pesanan ----------

/** Pesanan versi staff: sama seperti Order, ditambah profil customer. */
export interface StaffOrder extends Order {
    customer: CustomerProfileSummary | null;
}

export type OrderCountsByStatus = Record<OrderStatus, number>;

/** Filter GET /orders/manage. Nilai kosong sebaiknya tidak dikirim. */
export interface ManageOrdersFilters {
    status?: OrderStatus;
    pickup_date?: string; // YYYY-MM-DD
    from?: string; // YYYY-MM-DD
    to?: string; // YYYY-MM-DD
    order_type?: OrderType;
    search?: string;
}

export interface ManageOrdersResult {
    orders: StaffOrder[];
    /** Dihitung dari SEMUA pesanan, tidak ikut terfilter. */
    counts_by_status: OrderCountsByStatus;
}

/** Status tujuan yang diterima PATCH /orders/:id/status. */
export type UpdatableOrderStatus = Exclude<
    OrderStatus,
    "pending_payment" | "pending_confirmation"
>;

export interface UpdateOrderStatusPayload {
    new_status: UpdatableOrderStatus;
    /** Maks. 300 karakter. Wajib min. 5 karakter untuk membatalkan pesanan yang sudah diproduksi. */
    notes?: string;
}

// ---------- Ringkasan dashboard ----------

export interface OperationalSummary {
    today_date: string;
    total_orders: number;
    today_pickup_count: number;
    pending_cash_payments_count: number;
    pending_custom_reviews_count: number;
    counts_by_status: OrderCountsByStatus;
}

// ---------- Pembayaran ----------

/** Status satu baris transaksi (berbeda dari status gabungan per pesanan). */
export type PaymentRowStatus = "pending" | "paid" | "failed" | "refunded";
export type PaymentRowType = "dp" | "final";

/** Filter GET /payments/manage. Nilai kosong sebaiknya tidak dikirim. */
export interface ManagePaymentsFilters {
    status?: PaymentRowStatus;
    method?: PaymentMethod;
    type?: PaymentRowType;
    search?: string;
}

export interface ManagedPaymentOrder {
    id: string;
    order_number: string;
    customer_id: string;
    order_status: OrderStatus;
    pickup_date: string;
    pickup_time: string;
    total_amount: number;
    dp_amount: number;
    remaining_amount: number;
    customer: CustomerProfileSummary | null;
}

export interface ManagedPayment {
    id: string;
    order_id: string;
    payment_type: PaymentRowType;
    payment_method: PaymentMethod;
    amount: number;
    payment_status: PaymentRowStatus;
    reference_number: string | null;
    verified_by: string | null;
    paid_at: string | null;
    created_at: string;
    order: ManagedPaymentOrder | null;
}

/** Respons POST /payments/:paymentId/confirm-cash. */
export interface ConfirmCashResult {
    payment: Omit<ManagedPayment, "order">;
    order_status: OrderStatus;
    summary: OrderPaymentSummary;
}

/** Payload POST /payments/:paymentId/correct (khusus Owner, PRD §15 No. 16). */
export interface CorrectPaymentPayload {
    new_status: "failed" | "refunded";
    reason: string;
}

export interface CorrectPaymentResult {
    payment: Omit<ManagedPayment, "order">;
    summary: OrderPaymentSummary;
}

// ---------- Pesanan kedaluwarsa ----------

export interface ReleaseExpiredResult {
    released_count: number;
}

// ---------- Peninjauan Custom Cake (Owner) ----------

export type CustomCountsByStatus = Record<CustomApprovalStatus, number>;

export interface ManagedCustomOrderSummary {
    id: string;
    order_number: string;
    customer_id: string;
    production_slot_id: string | null;
    pickup_date: string;
    pickup_time: string;
    notes: string | null;
    total_amount: number;
    dp_amount: number;
    order_status: OrderStatus;
    created_at: string;
    customer: CustomerProfileSummary | null;
}

export interface ManagedCustomSlotSummary {
    id: string;
    slot_date: string;
    start_time: string;
    end_time: string;
    capacity: number;
    reserved_capacity: number;
    remaining_capacity: number;
    is_available: boolean;
}

export interface ManagedCustomRequest extends CustomRequest {
    order_item: {
        id: string;
        order_id: string;
        quantity: number;
        unit_price: number;
        subtotal: number;
        item_notes: string | null;
    } | null;
    order: ManagedCustomOrderSummary | null;
    production_slot: ManagedCustomSlotSummary | null;
}

export interface ManageCustomCakesFilters {
    approval_status?: CustomApprovalStatus;
    search?: string;
}

export interface ManageCustomCakesResult {
    requests: ManagedCustomRequest[];
    counts_by_status: CustomCountsByStatus;
}

export interface ReviewCustomCakePayload {
    decision: "approved" | "rejected" | "revision";
    proposed_price?: number;
    estimated_completion_at?: string | null;
    production_slot_id?: string | null;
    notes?: string;
}