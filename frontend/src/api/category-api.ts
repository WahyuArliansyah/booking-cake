// =============================================================
// API KATEGORI — Komunikasi Frontend dengan /api/categories
// =============================================================

import apiClient from "./api-client";
import type { ApiResponse } from "../types/auth";
import type { Category, CategoryPayload } from "../types/category";

/** GET /categories — Ambil daftar kategori aktif (publik, untuk katalog). */
export const getActiveCategoriesApi = () =>
  apiClient.get<ApiResponse<Category[]>>("/categories");

/** GET /categories/manage — Ambil seluruh kategori (aktif & nonaktif) untuk Owner. */
export const getManageCategoriesApi = () =>
  apiClient.get<ApiResponse<Category[]>>("/categories/manage");

/** POST /categories — Tambah kategori baru (khusus Owner). */
export const createCategoryApi = (payload: CategoryPayload) =>
  apiClient.post<ApiResponse<Category>>("/categories", payload);

/** PATCH /categories/:id — Perbarui kategori atau ubah status aktif (khusus Owner). */
export const updateCategoryApi = (id: string, payload: Partial<CategoryPayload>) =>
  apiClient.patch<ApiResponse<Category>>(`/categories/${id}`, payload);
