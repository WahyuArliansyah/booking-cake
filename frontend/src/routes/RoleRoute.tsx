// =============================================================
// ROLE ROUTE — "Pemeriksa Hak Akses Per Role"
// =============================================================
//
// Setelah user dipastikan SUDAH login, file ini memeriksa apakah
// PERAN (role) user tersebut cocok dengan halaman yang ingin dibuka.
//
// Contoh aturan dari PRD:
// - Halaman "/owner/*"   hanya boleh dibuka oleh role: ["owner"]
// - Halaman "/cashier/*" boleh dibuka oleh role: ["cashier", "owner"]
//   (sesuai PRD §4.3: Owner dapat mengakses seluruh fitur operasional Cashier)
// - Jika Customer mencoba membuka "/owner/dashboard", sistem akan
//   menolak dan mengembalikannya ke "/" (Homepage Customer).
//
// ALUR LOGIKANYA:
// 1. Jika masih loading -> tampilkan layar loading.
// 2. Jika belum login -> arahkan ke "/login".
// 3. Jika role user TIDAK ada di daftar allowedRoles -> arahkan kembali
//    ke halaman utama milik role-nya sendiri.
// 4. Jika role cocok -> izinkan tampilkan halaman (<Outlet />).
// =============================================================

import { Navigate, Outlet } from "react-router-dom";
import LoadingScreen from "../components/LoadingScreen";
import { useAuth } from "../context/AuthContext";
import type { Role } from "../types/auth";
import { getDefaultRouteByRole } from "./roleRedirect";

interface RoleRouteProps {
  /** Daftar role yang diizinkan mengakses halaman di dalam route ini. */
  allowedRoles: Role[];
}

export default function RoleRoute({ allowedRoles }: RoleRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuth();

  // Langkah 1: Tunggu pengecekan sesi selesai
  if (isLoading) {
    return <LoadingScreen message="Memverifikasi hak akses..." />;
  }

  // Langkah 2: Pastikan user benar-benar sudah login
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  // Langkah 3: Cek apakah role user termasuk yang diizinkan
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
  }

  // Langkah 4: Role sesuai -> izinkan akses halaman
  return <Outlet />;
}
