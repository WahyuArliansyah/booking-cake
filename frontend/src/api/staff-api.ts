// =============================================================
// API STAFF — Komunikasi Frontend dengan endpoint operasional
// Cashier & Owner: /orders/manage, /payments/manage, dst.
// =============================================================

import axios from "axios";
import apiClient from "./api-client";
import type { ApiResponse } from "../types/auth";
import type {
    ConfirmCashResult,
    CorrectPaymentPayload,
    CorrectPaymentResult,
    ManageCustomCakesFilters,
    ManageCustomCakesResult,
    ManageOrdersFilters,
    ManageOrdersResult,
    ManagePaymentsFilters,
    ManagedPayment,
    OperationalSummary,
    ReleaseExpiredResult,
    ReviewCustomCakePayload,
    StaffOrder,
    UpdateOrderStatusPayload,
} from "../types/staff";
import type { CustomRequest } from "../types/order";
import type { InitiatePaymentResult } from "../types/payment";

/**
 * Membuang nilai kosong ("" / undefined) dari filter sebelum dikirim.
 * Backend memvalidasi query dengan Zod, jadi string kosong seperti
 * status="" akan ditolak dengan error 400.
 */
function cleanParams<T extends object>(filters: T): Partial<T> {
    return Object.fromEntries(
        Object.entries(filters).filter(([, value]) => {
            if (value === undefined || value === null) return false;
            if (typeof value === "string" && value.trim() === "") return false;
            return true;
        })
    ) as Partial<T>;
}

/**
 * Ambil status HTTP dari error Axios (mis. 409), atau undefined.
 * toApiError() hanya memberi pesan, jadi ini dipakai untuk memutuskan
 * perlu memuat ulang data atau tidak.
 */
export function getErrorStatus(error: unknown): number | undefined {
    return axios.isAxiosError(error) ? error.response?.status : undefined;
}

// ---------- Pesanan ----------

/** GET /orders/manage/summary — Ringkasan metrik operasional. */
export const getOperationalSummaryApi = () =>
    apiClient.get<ApiResponse<OperationalSummary>>("/orders/manage/summary");

/** GET /orders/manage — Daftar seluruh pesanan + filter + profil customer. */
export const listManageOrdersApi = (filters: ManageOrdersFilters = {}) =>
    apiClient.get<ApiResponse<ManageOrdersResult>>("/orders/manage", {
        params: cleanParams(filters),
    });

/** PATCH /orders/:id/status — Ubah tahapan status pesanan (Cashier/Owner). */
export const updateOrderStatusApi = (
    orderId: string,
    payload: UpdateOrderStatusPayload
) =>
    apiClient.patch<ApiResponse<StaffOrder>>(`/orders/${orderId}/status`, payload);

/** POST /orders/release-expired — Lepas pesanan yang batas bayar DP-nya lewat. */
export const releaseExpiredOrdersApi = () =>
    apiClient.post<ApiResponse<ReleaseExpiredResult>>("/orders/release-expired");

// ---------- Pembayaran ----------

/** GET /payments/manage — Daftar seluruh transaksi untuk verifikasi & audit. */
export const listManagePaymentsApi = (filters: ManagePaymentsFilters = {}) =>
    apiClient.get<ApiResponse<ManagedPayment[]>>("/payments/manage", {
        params: cleanParams(filters),
    });

/** POST /payments/:paymentId/confirm-cash — Konfirmasi uang tunai diterima. */
export const confirmCashPaymentApi = (paymentId: string) =>
    apiClient.post<ApiResponse<ConfirmCashResult>>(
        `/payments/${paymentId}/confirm-cash`
    );

/** POST /payments/final (tunai oleh Cashier/Owner) — Catat pelunasan tunai langsung di kasir. */
export const collectFinalCashPaymentApi = (orderId: string) =>
    apiClient.post<ApiResponse<InitiatePaymentResult>>("/payments/final", {
        order_id: orderId,
        payment_method: "cash",
    });

/** POST /payments/:paymentId/correct — Koreksi kesalahan konfirmasi pembayaran (khusus Owner). */
export const correctPaymentStatusApi = (
    paymentId: string,
    payload: CorrectPaymentPayload
) =>
    apiClient.post<ApiResponse<CorrectPaymentResult>>(
        `/payments/${paymentId}/correct`,
        payload
    );

// ---------- Peninjauan Custom Cake (Khusus Owner) ----------

/** GET /orders/custom/manage — Daftar seluruh pengajuan Custom Cake + filter. */
export const listManageCustomCakesApi = (
    filters: ManageCustomCakesFilters = {}
) =>
    apiClient.get<ApiResponse<ManageCustomCakesResult>>("/orders/custom/manage", {
        params: cleanParams(filters),
    });

/** POST /orders/custom/:customRequestId/review — Owner setujui/revisi/tolak Custom Cake. */
export const reviewCustomCakeApi = (
    customRequestId: string,
    payload: ReviewCustomCakePayload
) =>
    apiClient.post<ApiResponse<CustomRequest>>(
        `/orders/custom/${customRequestId}/review`,
        payload
    );