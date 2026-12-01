// =============================================================
// DASHBOARD OWNER (PLACEHOLDER)
// =============================================================
//
// Halaman administrasi utama khusus untuk role Owner (PRD §4.3 & §10.3).
// Customer dan Cashier tidak diizinkan masuk ke halaman ini.
// =============================================================

import PlaceholderRoleSummary from "../../components/PlaceholderRoleSummary";
import { useAuth } from "../../context/AuthContext";

const ownerUpcomingFeatures = [
  "Manajemen produk, kategori, dan pembaruan stok Ready Stock",
  "Pengaturan kapasitas produksi & slot jadwal Pre-order",
  "Peninjauan pengajuan Custom Cake serta penentuan harga penawaran",
  "Manajemen akun Cashier, laporan penjualan, dan pengaturan toko",
];

export default function OwnerDashboardPage() {
  const { user } = useAuth();

  return (
    <PlaceholderRoleSummary
      title={`Dashboard Owner — Halo, ${user?.full_name ?? "Owner"}`}
      subtitle="Pusat kendali pemilik toko untuk mengelola katalog produk, kapasitas produksi, peninjauan Custom Cake, akun Cashier, dan laporan penjualan."
      stageBadge="Owner Dashboard · Placeholder"
      upcomingFeatures={ownerUpcomingFeatures}
    />
  );
}
