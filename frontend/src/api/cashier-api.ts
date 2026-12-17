// =============================================================
// API MANAJEMEN CASHIER — Komunikasi dengan /api/cashiers (Owner)
// =============================================================

import apiClient from "./api-client";
import type { ApiResponse } from "../types/auth";
import type {
  CashierAccount,
  CreateCashierPayload,
  ListCashiersFilters,
  ListCashiersResult,
  UpdateCashierPayload,
} from "../types/cashier";

/** GET /cashiers — Daftar seluruh akun Cashier + ringkasan aktif/nonaktif. */
export const listCashiersApi = (filters: ListCashiersFilters = {}) => {
  const params: Record<string, string> = {};
  if (filters.status) params.status = filters.status;
  if (filters.search?.trim()) params.search = filters.search.trim();
  return apiClient.get<ApiResponse<ListCashiersResult>>("/cashiers", { params });
};

/** POST /cashiers — Tambah akun Cashier baru. */
export const createCashierApi = (payload: CreateCashierPayload) =>
  apiClient.post<ApiResponse<CashierAccount>>("/cashiers", payload);

/** PATCH /cashiers/:id — Ubah data profil atau reset password Cashier. */
export const updateCashierApi = (id: string, payload: UpdateCashierPayload) =>
  apiClient.patch<ApiResponse<CashierAccount>>(`/cashiers/${id}`, payload);

/** PATCH /cashiers/:id/status — Aktifkan atau nonaktifkan akun Cashier. */
export const toggleCashierStatusApi = (id: string, isActive: boolean) =>
  apiClient.patch<ApiResponse<CashierAccount>>(`/cashiers/${id}/status`, {
    is_active: isActive,
  });
