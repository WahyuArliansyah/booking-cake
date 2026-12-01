// =============================================================
// API CLIENT — "Kurir" antara Frontend dan Backend
// =============================================================
//
// File ini membuat sebuah "kurir" (axios instance) yang bertugas
// mengirim request dari frontend ke backend dan menerima respons.
//
// FITUR UTAMA:
//
// 1. BASE URL OTOMATIS
//    Setiap request otomatis diarahkan ke alamat backend
//    (http://localhost:5000/api), jadi kita tidak perlu menulis
//    URL lengkap setiap kali.
//
// 2. AUTO-ATTACH TOKEN (Interceptor Request)
//    Sebelum setiap request dikirim, kurir ini otomatis
//    menempelkan "kartu identitas" (access token) ke header.
//    Jadi backend tahu siapa yang mengirim request.
//
// 3. AUTO-REFRESH TOKEN (Interceptor Response)
//    Jika backend menolak request karena token expired (401),
//    kurir ini OTOMATIS:
//    a) Mengambil refresh_token dari localStorage
//    b) Minta access_token baru ke backend
//    c) Mengulangi request yang gagal tadi
//    Semua ini terjadi di belakang layar — user tidak tahu.
//
// =============================================================

import axios from "axios";
import type { ApiResponse, AuthData, Session, User } from "../types/auth";

// ----- ACCESS TOKEN DI MEMORY -----
// Disimpan di variabel biasa (memory), BUKAN di localStorage.
// Alasan: Lebih aman dari serangan XSS (script jahat di browser).
// Kekurangan: Hilang saat halaman di-refresh, tapi kita bisa
// memulihkannya dari refresh_token (lihat AuthContext).

let accessToken: string | null = null;

/** Dipanggil oleh AuthContext untuk menyimpan token setelah login/refresh. */
export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

/** Dipanggil oleh interceptor untuk mendapatkan token saat ini. */
export const getAccessToken = () => accessToken;

// ----- REFRESH TOKEN DI LOCALSTORAGE -----
// Nama kunci (key) untuk menyimpan refresh_token di localStorage.
// localStorage = penyimpanan di browser yang tetap ada walau halaman di-refresh.

const REFRESH_TOKEN_KEY = "booking_cake_refresh_token";

/** Simpan refresh token ke localStorage. */
export const saveRefreshToken = (token: string) => {
  localStorage.setItem(REFRESH_TOKEN_KEY, token);
};

/** Ambil refresh token dari localStorage. */
export const getRefreshToken = () => {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
};

/** Hapus refresh token (dipanggil saat logout). */
export const removeRefreshToken = () => {
  localStorage.removeItem(REFRESH_TOKEN_KEY);
};

// =============================================================
// MEMBUAT AXIOS INSTANCE (SI KURIR)
// =============================================================

const apiClient = axios.create({
  // Semua request akan diawali dengan URL ini.
  // Contoh: apiClient.post("/auth/login") → POST http://localhost:5000/api/auth/login
  baseURL: import.meta.env.VITE_API_URL,

  // Timeout 15 detik — jika backend tidak merespons dalam 15 detik, batalkan.
  timeout: 15_000,

  // Header default: semua request mengirim dan menerima JSON.
  headers: { "Content-Type": "application/json" },
});

// =============================================================
// INTERCEPTOR REQUEST — "Tempel kartu identitas sebelum kirim"
// =============================================================
// Setiap kali apiClient mengirim request, kode ini dijalankan DULU.
// Fungsinya: menambahkan header Authorization berisi access token.
//
// Analoginya: Sebelum kurir berangkat, kita selipkan kartu identitas
// ke amplop supaya penerima (backend) tahu siapa pengirimnya.

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    // Tambahkan header: Authorization: Bearer <token>
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// =============================================================
// INTERCEPTOR RESPONSE — "Kalau ditolak, coba minta izin baru"
// =============================================================
// Setiap kali apiClient menerima respons ERROR, kode ini dijalankan.
//
// Alur logikanya:
//
//   1. User mengirim request ke backend
//   2. Backend menolak dengan status 401 (token expired)
//   3. Interceptor ini menangkap error 401
//   4. Ambil refresh_token dari localStorage
//   5. Kirim refresh_token ke POST /auth/refresh
//   6. Dapat access_token baru
//   7. Ulangi request yang gagal tadi dengan token baru
//   8. User tidak merasakan apa-apa — seolah lancar saja
//
// Jika refresh juga gagal (refresh token expired):
//   → Hapus semua token
//   → Redirect ke halaman login
//   → User harus login ulang
//
// PENTING: Ada mekanisme "antrian" untuk mencegah masalah saat
// banyak request gagal 401 bersamaan (misal: 5 request gagal
// dalam waktu yang sama). Tanpa antrian, kelimanya akan mencoba
// refresh sendiri-sendiri → kacau. Dengan antrian, hanya satu
// yang melakukan refresh, sisanya menunggu hasilnya.

// Flag: apakah sedang proses refresh? (true = sedang refresh)
let isRefreshing = false;

// Antrian: request-request yang menunggu hasil refresh.
// Masing-masing punya resolve (berhasil) dan reject (gagal).
let pendingRequests: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

/**
 * Setelah refresh berhasil/gagal, proses semua request yang menunggu.
 * - Jika berhasil: beri mereka token baru → mereka diulangi.
 * - Jika gagal: beri mereka error → mereka gagal juga.
 */
const processQueue = (error: unknown, token: string | null) => {
  pendingRequests.forEach(({ resolve, reject }) => {
    if (token) {
      resolve(token);
    } else {
      reject(error);
    }
  });
  // Kosongkan antrian setelah diproses
  pendingRequests = [];
};

apiClient.interceptors.response.use(
  // Jika respons SUKSES → langsung teruskan, tidak perlu diapa-apakan.
  (response) => response,

  // Jika respons ERROR → cek apakah 401 dan perlu refresh.
  async (error) => {
    const originalRequest = error.config;

    // Syarat untuk mencoba auto-refresh:
    // 1. Error-nya 401 (Unauthorized / token expired)
    // 2. Request ini belum pernah di-retry (cegah loop tanpa akhir)
    // 3. Bukan request ke endpoint /auth/refresh itu sendiri (cegah loop)
    // 4. Bukan request ke endpoint /auth/login (tidak perlu refresh)
    const isUnauthorized = error.response?.status === 401;
    const isNotRetried = !originalRequest._retry;
    const isNotRefreshEndpoint = !originalRequest.url?.includes("/auth/refresh");
    const isNotLoginEndpoint = !originalRequest.url?.includes("/auth/login");

    if (isUnauthorized && isNotRetried && isNotRefreshEndpoint && isNotLoginEndpoint) {
      // Tandai bahwa request ini sudah pernah di-retry
      originalRequest._retry = true;

      // Jika sudah ada proses refresh yang berjalan, masuk ke antrian saja
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingRequests.push({
            resolve: (token: string) => {
              // Setelah refresh berhasil, ulangi request dengan token baru
              originalRequest.headers.Authorization = `Bearer ${token}`;
              resolve(apiClient(originalRequest));
            },
            reject: (err: unknown) => {
              reject(err);
            },
          });
        });
      }

      // Belum ada yang refresh → kita yang mulai
      isRefreshing = true;

      try {
        const refreshToken = getRefreshToken();

        // Kalau tidak ada refresh token sama sekali, langsung gagal
        if (!refreshToken) {
          throw new Error("Tidak ada refresh token");
        }

        // Panggil endpoint refresh untuk minta access token baru.
        // Pakai axios biasa (bukan apiClient) supaya tidak kena interceptor lagi.
        const { data } = await axios.post<ApiResponse<{ session: Session }>>(
          `${import.meta.env.VITE_API_URL}/auth/refresh`,
          { refresh_token: refreshToken }
        );

        const newSession = data.data?.session;
        if (!newSession) throw new Error("Respons refresh tidak valid");

        // Simpan token-token baru
        setAccessToken(newSession.access_token);
        saveRefreshToken(newSession.refresh_token);

        // Proses semua request yang menunggu di antrian
        processQueue(null, newSession.access_token);

        // Ulangi request yang awalnya gagal, sekarang pakai token baru
        originalRequest.headers.Authorization = `Bearer ${newSession.access_token}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        // Refresh gagal → token benar-benar expired
        // Hapus semua data auth
        processQueue(refreshError, null);
        setAccessToken(null);
        removeRefreshToken();

        // Redirect ke halaman login
        // Pakai window.location agar halaman benar-benar dimuat ulang (state bersih)
        window.location.href = "/login";

        return Promise.reject(refreshError);
      } finally {
        // Selesai refresh (berhasil atau gagal), reset flag
        isRefreshing = false;
      }
    }

    // Untuk error selain 401, teruskan saja error-nya
    return Promise.reject(error);
  }
);

// =============================================================
// FUNGSI-FUNGSI API AUTH
// =============================================================
// Fungsi-fungsi di bawah ini adalah "shortcut" untuk memanggil
// endpoint autentikasi di backend. Dipanggil oleh AuthContext.

/** POST /auth/login — Login dengan email dan password. */
export const loginApi = (email: string, password: string) =>
  apiClient.post<ApiResponse<AuthData>>("/auth/login", { email, password });

/** POST /auth/register — Daftar akun baru (selalu jadi customer). */
export const registerApi = (data: { full_name: string; email: string; password: string; phone?: string }) =>
  apiClient.post<ApiResponse<AuthData>>("/auth/register", data);

/** POST /auth/refresh — Minta access token baru pakai refresh token. */
export const refreshApi = (refreshToken: string) =>
  apiClient.post<ApiResponse<{ session: Session }>>("/auth/refresh", { refresh_token: refreshToken });

/** POST /auth/forgot-password — Kirim email reset password. */
export const forgotPasswordApi = (email: string) =>
  apiClient.post<ApiResponse>("/auth/forgot-password", { email });

/** POST /auth/logout — Logout (invalidate token di server). */
export const logoutApi = () => apiClient.post<ApiResponse>("/auth/logout");

/** GET /auth/me — Ambil data profil user yang sedang login. */
export const getMeApi = () => apiClient.get<ApiResponse<User>>("/auth/me");

// =============================================================
// HELPER PENANGANAN ERROR API
// =============================================================
// Mengubah error mentah dari Axios/backend menjadi pesan yang rapi
// untuk ditampilkan di form (baik error umum maupun error per input).

export interface ParsedApiError {
  message: string;
  fields: Record<string, string | undefined>;
}

export function toApiError(error: unknown): ParsedApiError {
  if (axios.isAxiosError<ApiResponse>(error)) {
    // Kasus 1: Server merespons (misal 400 validasi, 401 password salah, 429 rate limit)
    if (error.response?.data) {
      const { message, errors } = error.response.data;
      const fields: Record<string, string | undefined> = {};

      if (Array.isArray(errors)) {
        errors.forEach((item) => {
          if (item.field && item.message) {
            fields[item.field] = item.message;
          }
        });
      }

      return {
        message: message || "Permintaan gagal diproses.",
        fields,
      };
    }

    // Kasus 2: Tidak ada respons dari server (backend mati / internet terputus)
    return {
      message: "Tidak dapat terhubung ke server. Pastikan server backend sedang berjalan.",
      fields: {},
    };
  }

  if (error instanceof Error) {
    return { message: error.message, fields: {} };
  }

  return { message: "Terjadi kesalahan. Silakan coba lagi.", fields: {} };
}

// Ekspor instance untuk dipakai di API calls lain (produk, pesanan, dll)
export default apiClient;
