// =============================================================
// CASHIER LAYOUT — "Kerangka Dashboard Cashier"
// =============================================================
//
// Menggunakan DashboardLayout dengan daftar menu khusus Cashier
// sesuai PRD §10.2:
// - Dashboard
// - Daftar Pesanan (dan update status)
// - Verifikasi Pembayaran
//
// Catatan: Sesuai PRD §4.2, Cashier TIDAK memiliki menu manajemen
// produk, stok, akun cashier, atau laporan penjualan Owner.
// =============================================================

import DashboardLayout, { type DashboardNavItem } from "./DashboardLayout";

const cashierNavItems: DashboardNavItem[] = [
  { to: "/cashier/dashboard", label: "Dashboard" },
  { to: "/cashier/orders", label: "Daftar Pesanan", badge: "Segera" },
  { to: "/cashier/payments", label: "Verifikasi Pembayaran", badge: "Segera" },
];

export default function CashierLayout() {
  return (
    <DashboardLayout
      panelTitle="Panel Cashier"
      navItems={cashierNavItems}
    />
  );
}
