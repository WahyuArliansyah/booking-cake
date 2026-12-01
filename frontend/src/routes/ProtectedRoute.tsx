// =============================================================
// PROTECTED ROUTE — "Satpam Halaman Khusus Member"
// =============================================================
//
// Tugas file ini sangat sederhana:
// Memastikan halaman di dalamnya HANYA bisa dibuka oleh user yang
// SUDAH LOGIN (baik Customer, Cashier, maupun Owner).
//
// ALUR LOGIKANYA:
// 1. Cek apakah sistem masih memeriksa sesi login (isLoading = true)?
//    -> Tampilkan layar loading sebentar (jangan langsung tendang ke login,
//       karena AuthContext mungkin sedang memulihkan sesi dari refresh token).
// 2. Jika pengecekan selesai dan user BELUM login (isAuthenticated = false)?
//    -> Arahkan ke halaman "/login", sambil mencatat halaman asal
//       yang tadi ingin dibuka (state.from).
// 3. Jika user SUDAH login?
//    -> Izinkan masuk dan tampilkan halaman tujuan (<Outlet />).
// =============================================================

import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import LoadingScreen from "../components/LoadingScreen";

export default function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  // Langkah 1: Tunggu sampai pengecekan refresh_token selesai
  if (isLoading) {
    return <LoadingScreen message="Memeriksa sesi login Anda..." />;
  }

  // Langkah 2: Jika belum login, arahkan ke halaman login
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Langkah 3: Sudah login -> tampilkan halaman anak di dalam route ini
  return <Outlet />;
}
