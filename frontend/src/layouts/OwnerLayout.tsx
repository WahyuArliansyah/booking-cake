// =============================================================
// OWNER LAYOUT — "Kerangka Dashboard Owner"
// =============================================================
//
// Menggunakan DashboardLayout dengan daftar menu lengkap Owner
// sesuai PRD §10.3 & §4.3:
// - Dashboard Owner
// - Manajemen Produk, Kategori & Stok
// - Kapasitas Produksi & Custom Cake
// - Manajemen Pesanan & Operasional Cashier
// - Manajemen Akun Cashier, Laporan Penjualan, dan Pengaturan
// =============================================================

import DashboardLayout, { type DashboardNavItem } from "./DashboardLayout";

const ownerNavItems: DashboardNavItem[] = [
  { to: "/owner/dashboard", label: "Dashboard Owner" },
  { to: "/cashier/dashboard", label: "Operasional Cashier" },
  { to: "/owner/categories", label: "Manajemen Kategori" },
  { to: "/owner/products", label: "Manajemen Produk" },
  { to: "/owner/capacity", label: "Kapasitas Produksi" },
  { to: "/owner/custom-cakes", label: "Custom Cake", badge: "Segera" },
  { to: "/owner/orders", label: "Manajemen Pesanan" },
  { to: "/owner/payments", label: "Verifikasi Pembayaran" },
  { to: "/owner/cashiers", label: "Manajemen Cashier", badge: "Segera" },
  { to: "/owner/reports", label: "Laporan Penjualan", badge: "Segera" },
  { to: "/owner/settings", label: "Pengaturan Toko", badge: "Segera" },
];

export default function OwnerLayout() {
  return (
    <DashboardLayout
      panelTitle="Panel Owner"
      navItems={ownerNavItems}
    />
  );
}
