// =============================================================
// TIPE DATA UNTUK AUTENTIKASI (AUTH)
// =============================================================
// File ini mendefinisikan "bentuk data" yang digunakan di seluruh
// fitur autentikasi. Bayangkan seperti cetakan kue — setiap data
// harus sesuai dengan cetakan yang sudah ditentukan di sini.
//
// Kenapa perlu? Karena TypeScript akan mengingatkan kita kalau
// ada data yang salah bentuk (misal: lupa kirim email saat login).
// =============================================================

// ----- TIPE UNTUK USER -----

/** Role (peran) pengguna di sistem Booking Cake. */
export type Role = "owner" | "cashier" | "customer";

/**
 * Data profil pengguna yang dikembalikan backend setelah login.
 *
 * Contoh isi:
 * {
 *   id: "abc-123",
 *   email: "john@example.com",
 *   full_name: "John Doe",
 *   phone: "081234567890",
 *   role: "customer",
 *   avatar_url: null
 * }
 */
export interface User {
  id: string;
  email: string;
  full_name: string;
  phone: string | null; // Bisa kosong (null) karena telepon opsional
  role: Role;
  avatar_url: string | null; // Bisa kosong jika belum upload foto
}

// ----- TIPE UNTUK SESSION (TOKEN) -----

/**
 * Data session (sesi login) yang dikembalikan backend.
 * Berisi token-token yang dibutuhkan untuk mengakses API.
 *
 * - access_token  : "Kartu identitas" yang dikirim di setiap request ke backend.
 * - refresh_token : Dipakai untuk minta access_token baru kalau yang lama expired.
 * - expires_in    : Berapa detik lagi access_token akan expired (misal: 3600 = 1 jam).
 * - expires_at    : Waktu pasti kapan access_token expired (Unix timestamp).
 */
export interface Session {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  expires_at?: number;
}

// ----- TIPE UNTUK REQUEST (DATA YANG DIKIRIM KE BACKEND) -----

/** Data yang dikirim saat user menekan tombol Login. */
export interface LoginRequest {
  email: string;
  password: string;
}

/** Data yang dikirim saat user mendaftar akun baru. */
export interface RegisterRequest {
  full_name: string;
  email: string;
  password: string;
  phone?: string; // Opsional, boleh tidak diisi
}

// ----- TIPE UNTUK RESPONSE (DATA YANG DITERIMA DARI BACKEND) -----

/**
 * Format standar respons dari backend Booking Cake.
 * Semua endpoint mengembalikan format yang sama:
 *
 * {
 *   success: true/false,
 *   message: "Pesan untuk user",
 *   data: { ... },        ← isi data (opsional)
 *   errors: [{ ... }]     ← detail error validasi (opsional)
 * }
 *
 * Huruf `T` adalah "Generic" — artinya bentuk `data` bisa berbeda-beda
 * tergantung endpoint yang dipanggil.
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  errors?: Array<{ field: string; message: string }>;
}

/**
 * Data khusus yang dikembalikan endpoint login dan register.
 * Berisi profil user + session (token).
 */
export interface AuthData {
  user: User;
  session: Session | null; // Null jika email belum diverifikasi
  requires_email_confirmation?: boolean;
}
