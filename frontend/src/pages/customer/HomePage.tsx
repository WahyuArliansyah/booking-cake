// =============================================================
// HOMEPAGE CUSTOMER (PLACEHOLDER)
// =============================================================
//
// Halaman utama untuk Customer (PRD §10.1 & §5.1).
// Menampilkan sapaan sesuai status login (sudah login atau tamu)
// serta ringkasan fitur Customer yang akan dikembangkan pada Tahap 2-5.
// =============================================================

import { Link, Navigate } from "react-router-dom";
import LoadingScreen from "../../components/LoadingScreen";
import PlaceholderRoleSummary from "../../components/PlaceholderRoleSummary";
import { useAuth } from "../../context/AuthContext";
import { getDefaultRouteByRole } from "../../routes/roleRedirect";

const customerUpcomingFeatures = [
  "Katalog Produk, kategori, harga, dan info stok Ready Stock",
  "Pemesanan Ready Stock & Pre-order berdasarkan kapasitas produksi",
  "Pengajuan Custom Cake dengan upload referensi desain",
  "Pembayaran DP 50% (Simulasi Bank/VA atau Tunai) & Tracking Pesanan",
];

export default function HomePage() {
  const { user, isAuthenticated, isLoading } = useAuth();

  // Tunggu pemeriksaan sesi awal agar Owner/Cashier langsung diarahkan ke dashboard-nya
  if (isLoading) {
    return <LoadingScreen message="Memeriksa sesi login Anda..." />;
  }

  // Jika yang membuka "/" adalah Owner atau Cashier, langsung arahkan ke dashboard masing-masing
  if (user && (user.role === "owner" || user.role === "cashier")) {
    return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
  }

  return (
    <div className="space-y-6">
      {!isAuthenticated && (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-gold/40 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-mocha">
              Selamat datang di Booking Cake
            </p>
            <p className="mt-1 text-sm text-warm-gray">
              Silakan masuk atau daftar akun Customer untuk memesan kue dan memantau pesanan Anda.
            </p>
          </div>
          <div className="flex shrink-0 gap-2.5">
            <Link
              to="/login"
              className="inline-flex min-h-11 items-center rounded-xl bg-mocha px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-mocha-dark"
            >
              Masuk
            </Link>
            <Link
              to="/register"
              className="inline-flex min-h-11 items-center rounded-xl border border-beige bg-ivory px-5 py-2.5 text-sm font-semibold text-espresso transition-colors hover:bg-beige"
            >
              Daftar
            </Link>
          </div>
        </div>
      )}

      <PlaceholderRoleSummary
        title={
          isAuthenticated && user
            ? `Selamat datang, ${user.full_name}`
            : "Modern Luxury Patisserie"
        }
        subtitle="Halaman utama Customer untuk menjelajahi katalog kue, memilih Ready Stock atau Pre-order, hingga memantau status pesanan."
        stageBadge="Customer Area"
        upcomingFeatures={customerUpcomingFeatures}
      />
    </div>
  );
}
