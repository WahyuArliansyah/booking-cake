// =============================================================
// LOGOUT BUTTON — "Tombol Keluar Akun"
// =============================================================
//
// Komponen tombol Logout yang bisa dipakai ulang di halaman
// Customer, Cashier, maupun Owner (serta di navbar/sidebar).
//
// ALUR LOGIKANYA SAAT TOMBOL DIKLIK:
// 1. Ubah state `isLoggingOut` menjadi true -> tombol berubah jadi
//    "Keluar..." dan dinonaktifkan supaya tidak diklik dua kali.
// 2. Panggil fungsi `logout()` dari AuthContext:
//    - Mengirim permintaan ke backend POST /api/auth/logout
//    - Menghapus access_token dari memory
//    - Menghapus refresh_token dari localStorage
//    - Mengosongkan data user di React state
// 3. Arahkan user kembali ke halaman "/login".
// =============================================================

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

interface LogoutButtonProps {
  /** Tambahan class Tailwind jika ingin menyesuaikan ukuran/tata letak. */
  className?: string;
  /** Fungsi opsional yang dijalankan sebelum/sesudah logout (misal tutup menu mobile). */
  onLogoutComplete?: () => void;
  /** Teks tombol (default: "Keluar"). */
  label?: string;
}

export default function LogoutButton({
  className = "",
  onLogoutComplete,
  label = "Keluar",
}: LogoutButtonProps) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    // Cegah klik berulang saat proses logout masih berjalan
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    try {
      await logout();
      onLogoutComplete?.();
      navigate("/login", { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isLoggingOut}
      className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-error/30 bg-white px-4 py-2 text-sm font-semibold text-error transition-colors hover:bg-error/10 disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      <svg
        aria-hidden="true"
        className="h-4 w-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
        />
      </svg>
      <span>{isLoggingOut ? "Keluar..." : label}</span>
    </button>
  );
}
