// =============================================================
// AUTH CONTEXT — "Pusat Kendali Autentikasi"
// =============================================================
//
// File ini adalah PUSAT dari seluruh sistem login di frontend.
//
// APA ITU CONTEXT?
// Context adalah cara React untuk "membagikan data" ke semua
// komponen tanpa harus mengoper data lewat props satu per satu.
//
// Bayangkan sebuah gedung kantor:
// - Tanpa Context: setiap lantai harus minta kartu akses dari
//   lantai di bawahnya, lalu diteruskan ke atas.
// - Dengan Context: ada kartu master di resepsionis yang bisa
//   diakses langsung dari lantai manapun.
//
// APA YANG DIKELOLA DI SINI?
// 1. Data user yang sedang login (nama, email, role)
// 2. Token akses (disimpan di memory)
// 3. Refresh token (disimpan di localStorage)
// 4. Fungsi login, register, dan logout
// 5. Status loading saat mengecek apakah user masih login
//
// ALUR SAAT APLIKASI PERTAMA KALI DIBUKA:
// 1. Cek apakah ada refresh_token di localStorage
// 2. Jika ada → kirim ke backend untuk minta access_token baru
// 3. Jika berhasil → ambil data profil user → user tetap login
// 4. Jika gagal → user perlu login ulang
//
// =============================================================

import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  getRefreshToken,
  loginApi,
  logoutApi,
  getMeApi,
  refreshApi,
  registerApi,
  removeRefreshToken,
  saveRefreshToken,
  setAccessToken,
} from "../api/api-client";
import type { User } from "../types/auth";

// ----- TIPE DATA UNTUK CONTEXT -----

/**
 * Ini adalah "kontrak" yang menjelaskan data dan fungsi apa saja
 * yang tersedia dari AuthContext.
 *
 * Setiap komponen yang menggunakan useAuth() akan mendapatkan
 * semua properti dan fungsi yang didefinisikan di sini.
 */
interface AuthContextType {
  /** Data user yang sedang login. Null jika belum login. */
  user: User | null;

  /** True saat sedang mengecek status login (saat halaman pertama kali dimuat). */
  isLoading: boolean;

  /** True jika user sudah login (ada data user). */
  isAuthenticated: boolean;

  /** Fungsi untuk login. Mengembalikan data user jika berhasil. */
  login: (email: string, password: string) => Promise<User>;

  /** Fungsi untuk daftar akun baru. Mengembalikan pesan dari backend. */
  register: (data: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
  }) => Promise<{ user: User; message: string; requiresConfirmation: boolean }>;

  /** Fungsi untuk logout. Menghapus semua data auth. */
  logout: () => Promise<void>;

  updateUser: (user: User) => void;
}

// ----- MEMBUAT CONTEXT -----

// Buat Context dengan nilai awal null.
// Nilai sebenarnya akan diisi oleh AuthProvider di bawah.
const AuthContext = createContext<AuthContextType | null>(null);

// ----- AUTH PROVIDER -----

/**
 * AuthProvider membungkus seluruh aplikasi dan menyediakan
 * data autentikasi ke semua komponen di dalamnya.
 *
 * Cara pakai di App.tsx:
 *
 *   <AuthProvider>
 *     <App />
 *   </AuthProvider>
 *
 * Setelah dibungkus, komponen manapun bisa mengakses data auth:
 *
 *   const { user, login, logout } = useAuth();
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  // ----- STATE (DATA YANG BISA BERUBAH) -----

  // Data user yang sedang login. Null = belum login.
  const [user, setUser] = useState<User | null>(null);

  // Apakah sedang mengecek status login?
  // Dimulai dari true karena saat pertama kali buka halaman,
  // kita perlu cek dulu apakah user masih login atau tidak.
  const [isLoading, setIsLoading] = useState(true);

  // =========================================================
  // EFEK: CEK STATUS LOGIN SAAT PERTAMA KALI BUKA HALAMAN
  // =========================================================
  //
  // useEffect dengan array kosong [] hanya dijalankan SEKALI
  // saat komponen pertama kali dimuat (mount).
  //
  // Alur:
  // 1. Cek apakah ada refresh_token di localStorage
  // 2. Jika TIDAK ada → user belum login → selesai
  // 3. Jika ADA → kirim ke backend untuk minta access_token baru
  // 4. Jika berhasil → simpan access_token + ambil data profil
  // 5. Jika gagal → hapus token lama → user perlu login ulang
  //
  useEffect(() => {
    const restoreSession = async () => {
      const refreshToken = getRefreshToken();

      // Tidak ada refresh token → pasti belum login
      if (!refreshToken) {
        setIsLoading(false);
        return;
      }

      try {
        // Langkah 1: Minta access token baru menggunakan refresh token
        const { data: refreshData } = await refreshApi(refreshToken);
        const session = refreshData.data?.session;

        if (!session) {
          throw new Error("Session tidak valid");
        }

        // Langkah 2: Simpan token-token baru
        setAccessToken(session.access_token);
        saveRefreshToken(session.refresh_token);

        // Langkah 3: Ambil data profil user dari backend
        // Karena access_token sudah di-set, request ini akan otomatis
        // menyertakan token di header (berkat interceptor di api-client)
        const { data: meData } = await getMeApi();

        if (meData.data) {
          // Berhasil! User masih login.
          setUser(meData.data);
        }
      } catch {
        // Gagal memulihkan sesi → token sudah tidak valid
        // Bersihkan sisa-sisa token lama
        setAccessToken(null);
        removeRefreshToken();
        // User akan melihat halaman login
      } finally {
        // Apapun hasilnya, loading selesai
        setIsLoading(false);
      }
    };

    restoreSession();
  }, []);

  // =========================================================
  // FUNGSI LOGIN
  // =========================================================
  //
  // Alur:
  // 1. Kirim email + password ke backend POST /auth/login
  // 2. Backend memverifikasi → mengembalikan user + session
  // 3. Simpan access_token di memory (setAccessToken)
  // 4. Simpan refresh_token di localStorage (saveRefreshToken)
  // 5. Simpan data user di state (setUser)
  // 6. Return data user ke komponen pemanggil
  //
  const login = async (email: string, password: string): Promise<User> => {
    const { data: response } = await loginApi(email, password);

    // Jika backend mengembalikan success: false
    if (!response.success || !response.data) {
      throw new Error(response.message || "Login gagal");
    }

    const { user: userData, session } = response.data;

    // Simpan token-token
    if (session) {
      setAccessToken(session.access_token);
      saveRefreshToken(session.refresh_token);
    }

    // Simpan data user ke state → komponen lain langsung tahu ada user baru
    setUser(userData);

    return userData;
  };

  // =========================================================
  // FUNGSI REGISTER
  // =========================================================
  //
  // Mirip dengan login, tapi:
  // - Mengirim data pendaftaran (nama, email, password, telepon)
  // - Jika email confirmation aktif di Supabase, session bisa null
  //   (user harus verifikasi email dulu sebelum bisa login)
  //
  const register = async (data: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
  }) => {
    const { data: response } = await registerApi(data);

    if (!response.success || !response.data) {
      throw new Error(response.message || "Registrasi gagal");
    }

    const { user: userData, session } = response.data;
    const requiresConfirmation = !session;

    // Jika session ada (email confirmation tidak aktif),
    // langsung login-kan user
    if (session) {
      setAccessToken(session.access_token);
      saveRefreshToken(session.refresh_token);
      setUser(userData);
    }

    return {
      user: userData,
      message: response.message,
      requiresConfirmation,
    };
  };

  // =========================================================
  // FUNGSI LOGOUT
  // =========================================================
  //
  // Alur:
  // 1. Kirim request logout ke backend (invalidate token di server)
  // 2. Hapus access_token dari memory
  // 3. Hapus refresh_token dari localStorage
  // 4. Kosongkan data user dari state
  //
  // Jika request ke backend gagal (misal: network error),
  // kita tetap menghapus data lokal agar user bisa login ulang.
  //
  const logout = async () => {
    try {
      // Beritahu backend agar token diinvalidasi di sisi server
      await logoutApi();
    } catch {
      // Gagal logout di server? Tidak apa-apa, lanjut bersihkan lokal.
      // Ini bisa terjadi jika token sudah expired atau network error.
    } finally {
      // Bersihkan semua data auth di frontend
      setAccessToken(null);
      removeRefreshToken();
      setUser(null);
    }
  };

  // =========================================================
  // RENDER: BAGIKAN DATA KE SELURUH APLIKASI
  // =========================================================

  // Kumpulkan semua data dan fungsi yang ingin dibagikan
  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated: !!user, // !! mengubah null/object menjadi false/true
    login,
    register,
    logout,
    updateUser: setUser,
  };

  return (
    // AuthContext.Provider membagikan `value` ke semua komponen
    // yang ada di dalam {children}
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// =============================================================
// HOOK: useAuth()
// =============================================================
//
// Hook ini adalah cara komponen mengakses data autentikasi.
//
// Cara pakai:
//
//   function ProfilePage() {
//     const { user, logout } = useAuth();
//     return <p>Halo, {user?.full_name}!</p>;
//   }
//
// Jika dipanggil di luar AuthProvider, akan error — ini sengaja
// untuk memastikan AuthProvider selalu membungkus aplikasi.
//
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error(
      "useAuth() harus digunakan di dalam <AuthProvider>. " +
      "Pastikan App.tsx dibungkus dengan <AuthProvider>."
    );
  }
  return context;
}
