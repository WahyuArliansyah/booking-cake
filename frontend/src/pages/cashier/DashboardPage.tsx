// =============================================================
// DASHBOARD CASHIER (PLACEHOLDER)
// =============================================================
//
// Halaman utama operasional untuk role Cashier (dan Owner, sesuai PRD §4.3).
// Hanya dapat diakses setelah login dengan role "cashier" atau "owner".
// =============================================================

import PlaceholderRoleSummary from "../../components/PlaceholderRoleSummary";
import { useAuth } from "../../context/AuthContext";

const cashierUpcomingFeatures = [
  "Ringkasan pesanan masuk dan antrean operasional hari ini",
  "Daftar & detail pesanan berdasarkan status serta tanggal pengambilan",
  "Verifikasi pembayaran DP dan konfirmasi pembayaran tunai di toko",
  "Pembaruan status pesanan (Siap Diambil, Pelunasan, hingga Selesai)",
];

export default function CashierDashboardPage() {
  const { user } = useAuth();

  return (
    <PlaceholderRoleSummary
      title={`Dashboard Cashier — Halo, ${user?.full_name ?? "Cashier"}`}
      subtitle="Pusat operasional harian untuk memeriksa daftar pesanan, mengonfirmasi pembayaran tunai, dan memperbarui status pesanan customer."
      stageBadge="Cashier Dashboard · Placeholder"
      upcomingFeatures={cashierUpcomingFeatures}
    />
  );
}
