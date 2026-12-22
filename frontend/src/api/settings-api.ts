// =============================================================
// API PENGATURAN TOKO — Komunikasi dengan /api/settings
// =============================================================

import apiClient from "./api-client";
import type { ApiResponse } from "../types/auth";
import type {
  PublicStoreSettings,
  StoreSettings,
  UpdateStoreSettingsPayload,
} from "../types/settings";

/** GET /settings/public — Info & kebijakan operasional toko (publik). */
export const getPublicSettingsApi = () =>
  apiClient.get<ApiResponse<PublicStoreSettings>>("/settings/public");

/** GET /settings — Seluruh pengaturan toko (khusus Owner). */
export const getManageSettingsApi = () =>
  apiClient.get<ApiResponse<StoreSettings>>("/settings");

/** PATCH /settings — Simpan perubahan pengaturan toko (khusus Owner). */
export const updateSettingsApi = (payload: UpdateStoreSettingsPayload) =>
  apiClient.patch<ApiResponse<StoreSettings>>("/settings", payload);
