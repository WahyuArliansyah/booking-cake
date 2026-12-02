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

import { useAuth } from "../context/AuthContext";
import DashboardLayout, { type DashboardNavItem } from "./DashboardLayout";

const baseCashierNavItems: DashboardNavItem[] = [
  { to: "/cashier/dashboard", label: "Dashboard" },
  { to: "/cashier/orders", label: "Daftar Pesanan", badge: "Segera" },
  { to: "/cashier/payments", label: "Verifikasi Pembayaran", badge: "Segera" },
];

export default function CashierLayout() {
  const { user } = useAuth();
  const isOwner = user?.role === "owner";

  // Jika Owner masuk ke halaman Cashier (PRD §4.3), tampilkan menu Dashboard Owner di sidebar.
  // Jika akun Cashier yang login, menu ini tidak ditampilkan (PRD §4.2).
  const navItems: DashboardNavItem[] = isOwner
    ? [...baseCashierNavItems,
    { to: "/owner/dashboard", label: "Dashboard Owner" },]
    : baseCashierNavItems;

  return <DashboardLayout panelTitle="Panel Cashier" navItems={navItems} />;
}
