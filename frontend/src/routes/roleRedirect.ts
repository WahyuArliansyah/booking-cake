// =============================================================
// ROLE REDIRECT HELPER — "Penunjuk Arah Berdasarkan Peran"
// =============================================================
//
// File ini menentukan halaman tujuan default setiap pengguna
// setelah berhasil login atau saat mencoba masuk ke halaman yang
// bukan haknya.
//
// Aturan arah sesuai PRD Booking Cake:
// - owner    → /owner/dashboard   (Dashboard Owner)
// - cashier  → /cashier/dashboard (Dashboard Operasional Cashier)
// - customer → /                  (Homepage Customer)
//
// Kenapa dipisah ke file sendiri?
// Supaya aturan tujuan tiap role hanya ditulis di SATU tempat.
// Jika nanti alamat dashboard berubah, cukup ubah di file ini saja.
// =============================================================

import type { Role } from "../types/auth";

/**
 * Mengembalikan alamat halaman utama sesuai peran (role) user.
 */
export function getDefaultRouteByRole(role: Role): string {
  switch (role) {
    case "owner":
      return "/owner/dashboard";
    case "cashier":
      return "/cashier/dashboard";
    case "customer":
    default:
      return "/";
  }
}
