// =============================================================
// API PROFIL — Komunikasi Frontend dengan /api/auth/me
// =============================================================

import apiClient from "./api-client";
import type { ApiResponse, User } from "../types/auth";

/** Data yang boleh diubah user lewat PATCH /auth/me. */
export interface UpdateProfileRequest {
    full_name?: string;
    /** null = hapus nomor telepon. */
    phone?: string | null;
}

/** PATCH /auth/me — Ubah nama dan/atau nomor telepon sendiri. */
export const updateMeApi = (data: UpdateProfileRequest) =>
    apiClient.patch<ApiResponse<User>>("/auth/me", data);

/**
 * POST /auth/me/avatar — Unggah foto profil (field form: "avatar").
 *
 * Header multipart wajib ditulis eksplisit. apiClient punya header bawaan
 * "application/json", dan Axios akan mengubah FormData menjadi JSON kalau
 * header itu dibiarkan, sehingga file tidak pernah sampai ke backend.
 * Boundary multipart ditambahkan otomatis oleh browser.
 */
export const uploadAvatarApi = (file: File) => {
    const formData = new FormData();
    formData.append("avatar", file);
    return apiClient.post<ApiResponse<User>>("/auth/me/avatar", formData, {
        headers: { "Content-Type": "multipart/form-data" },
    });
};

/** DELETE /auth/me/avatar — Hapus foto profil. */
export const deleteAvatarApi = () =>
    apiClient.delete<ApiResponse<User>>("/auth/me/avatar");