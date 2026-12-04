// =============================================================
// API PRODUK — Komunikasi Frontend dengan /api/products
// =============================================================

import apiClient from "./api-client";
import type { ApiResponse } from "../types/auth";
import type {
  Product,
  ProductImage,
  ProductPayload,
  ProductVariant,
  ProductVariantPayload,
} from "../types/product";

/** GET /products — Ambil katalog produk aktif (publik). */
export const getActiveProductsApi = (params?: {
  category_id?: string;
  search?: string;
}) => apiClient.get<ApiResponse<Product[]>>("/products", { params });

/** GET /products/:id — Ambil detail 1 produk aktif (publik). */
export const getActiveProductByIdApi = (id: string) =>
  apiClient.get<ApiResponse<Product>>(`/products/${id}`);

/** GET /products/manage — Ambil seluruh produk, varian, stok, dan foto (Owner). */
export const getManageProductsApi = () =>
  apiClient.get<ApiResponse<Product[]>>("/products/manage");

/** POST /products — Tambah produk baru (Owner). */
export const createProductApi = (payload: ProductPayload) =>
  apiClient.post<ApiResponse<Product>>("/products", payload);

/** PATCH /products/:id — Perbarui data produk atau status aktif (Owner). */
export const updateProductApi = (id: string, payload: Partial<ProductPayload>) =>
  apiClient.patch<ApiResponse<Product>>(`/products/${id}`, payload);

/** POST /products/:id/variants — Tambah varian dan stok Ready Stock (Owner). */
export const createVariantApi = (productId: string, payload: ProductVariantPayload) =>
  apiClient.post<ApiResponse<ProductVariant>>(`/products/${productId}/variants`, payload);

/** PATCH /products/:id/variants/:variantId — Perbarui varian atau stok Ready Stock (Owner). */
export const updateVariantApi = (
  productId: string,
  variantId: string,
  payload: Partial<ProductVariantPayload>
) =>
  apiClient.patch<ApiResponse<ProductVariant>>(
    `/products/${productId}/variants/${variantId}`,
    payload
  );

/** POST /products/:id/images — Upload foto produk ke Supabase Storage (Owner). */
export const uploadProductImageApi = (productId: string, file: File, isPrimary: boolean) => {
  const formData = new FormData();
  formData.append("image", file);
  formData.append("is_primary", String(isPrimary));

  return apiClient.post<ApiResponse<ProductImage>>(
    `/products/${productId}/images`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } }
  );
};

/** PATCH /products/:id/images/:imageId/primary — Jadikan foto utama (Owner). */
export const setPrimaryProductImageApi = (productId: string, imageId: string) =>
  apiClient.patch<ApiResponse<ProductImage>>(
    `/products/${productId}/images/${imageId}/primary`
  );

/** DELETE /products/:id/images/:imageId — Hapus foto produk (Owner). */
export const deleteProductImageApi = (productId: string, imageId: string) =>
  apiClient.delete<ApiResponse>(`/products/${productId}/images/${imageId}`);
