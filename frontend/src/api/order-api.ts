// =============================================================
// API TRANSAKSI & PESANAN — Komunikasi Frontend dengan /api/orders
// =============================================================

import apiClient from "./api-client";
import type { ApiResponse } from "../types/auth";
import type {
  CreateCustomCakePayload,
  CreateStandardOrderPayload,
  CustomReferenceUploadResult,
  Order,
  ReviseCustomCakePayload,
} from "../types/order";

/** POST /orders — Buat pesanan Ready Stock dan/atau Pre-order (Customer). */
export const createStandardOrderApi = (payload: CreateStandardOrderPayload) =>
  apiClient.post<ApiResponse<Order>>("/orders", payload);

/** POST /orders/custom-reference — Upload referensi gambar Custom Cake (Customer). */
export const uploadCustomReferenceApi = (file: File) => {
  const formData = new FormData();
  formData.append("image", file);

  return apiClient.post<ApiResponse<CustomReferenceUploadResult>>(
    "/orders/custom-reference",
    formData,
    { headers: { "Content-Type": "multipart/form-data" } }
  );
};

/** POST /orders/custom — Ajukan Custom Cake (Customer). */
export const createCustomCakeOrderApi = (payload: CreateCustomCakePayload) =>
  apiClient.post<ApiResponse<Order>>("/orders/custom", payload);

/** PATCH /orders/custom/:customRequestId/revise — Kirim revisi desain Custom Cake (Customer). */
export const reviseCustomCakeOrderApi = (
  customRequestId: string,
  payload: ReviseCustomCakePayload
) =>
  apiClient.patch<ApiResponse<Order>>(
    `/orders/custom/${customRequestId}/revise`,
    payload
  );

/** POST /orders/custom/:customRequestId/accept — Setujui penawaran harga Owner (Customer). */
export const acceptCustomQuotationApi = (customRequestId: string) =>
  apiClient.post<ApiResponse<Order>>(`/orders/custom/${customRequestId}/accept`);

/** GET /orders/my — Ambil seluruh riwayat pesanan milik Customer yang login. */
export const getMyOrdersApi = () =>
  apiClient.get<ApiResponse<Order[]>>("/orders/my");

/** GET /orders/:id — Ambil detail 1 pesanan (Customer pemilik / Staff). */
export const getOrderDetailApi = (id: string) =>
  apiClient.get<ApiResponse<Order>>(`/orders/${id}`);

/** POST /orders/:id/cancel — Batalkan pesanan sebelum diproses (Customer). */
export const cancelMyOrderApi = (id: string, reason?: string) =>
  apiClient.post<ApiResponse>(`/orders/${id}/cancel`, reason ? { reason } : {});
