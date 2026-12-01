// =============================================================
// GUEST ROUTE — "Penjaga Halaman Khusus Tamu (Belum Login)"
// =============================================================
//
// Kebalikan dari ProtectedRoute!
// Halaman seperti Login, Register, dan Lupa Password hanya masuk akal
// dibuka oleh orang yang BELUM login.
//
// Bayangkan kalau user sudah login sebagai Owner, lalu iseng
// membuka "/login" — tidak perlu isi form login lagi, langsung saja
// antar ke "/owner/dashboard".
//
// ALUR LOGIKANYA:
// 1. Jika masih memeriksa sesi (isLoading = true) -> tampilkan loading.
// 2. Jika user SUDAH login -> arahkan otomatis ke halaman default role-nya.
// 3. Jika user BELUM login -> tampilkan halaman Login / Register (<Outlet />).
// =============================================================

import { Navigate, Outlet } from "react-router-dom";
import LoadingScreen from "../components/LoadingScreen";
import { useAuth } from "../context/AuthContext";
import { getDefaultRouteByRole } from "./roleRedirect";

export default function GuestRoute() {
  const { user, isAuthenticated, isLoading } = useAuth();

  // Langkah 1: Tunggu pengecekan sesi awal selesai
  if (isLoading) {
    return <LoadingScreen message="Menyiapkan halaman..." />;
  }

  // Langkah 2: Sudah login -> langsung arahkan ke dashboard sesuai role
  if (isAuthenticated && user) {
    return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
  }

  // Langkah 3: Belum login -> boleh melihat halaman tamu (Login/Register)
  return <Outlet />;
}
