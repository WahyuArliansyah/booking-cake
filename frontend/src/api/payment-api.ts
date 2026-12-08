// =============================================================
// API PEMBAYARAN — Komunikasi Frontend dengan /api/payments
// =============================================================

import apiClient from "./api-client";
import type { ApiResponse } from "../types/auth";
import type {
  InitiatePaymentResult,
  OrderPaymentData,
  PaymentMethod,
  SimulatePaymentResult,
} from "../types/payment";

/** GET /payments/order/:orderId — Ambil ringkasan pembayaran, instruksi & riwayat transaksi. */
export const getOrderPaymentSummaryApi = (orderId: string) =>
  apiClient.get<ApiResponse<OrderPaymentData>>(`/payments/order/${orderId}`);

/** POST /payments/dp — Pilih atau ubah metode pembayaran DP 50% (Customer). */
export const initiateDpPaymentApi = (
  orderId: string,
  paymentMethod: PaymentMethod
) =>
  apiClient.post<ApiResponse<InitiatePaymentResult>>("/payments/dp", {
    order_id: orderId,
    payment_method: paymentMethod,
  });

/** POST /payments/final — Pilih metode pelunasan sisa 50% (Customer / Staff). */
export const initiateFinalPaymentApi = (
  orderId: string,
  paymentMethod: PaymentMethod
) =>
  apiClient.post<ApiResponse<InitiatePaymentResult>>("/payments/final", {
    order_id: orderId,
    payment_method: paymentMethod,
  });

/** POST /payments/:paymentId/simulate — Jalankan hasil simulasi Bank / VA (Customer). */
export const simulatePaymentResultApi = (
  paymentId: string,
  outcome: "paid" | "failed" = "paid"
) =>
  apiClient.post<ApiResponse<SimulatePaymentResult>>(
    `/payments/${paymentId}/simulate`,
    { outcome }
  );
