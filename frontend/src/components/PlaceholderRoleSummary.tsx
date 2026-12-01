// =============================================================
// PLACEHOLDER ROLE SUMMARY — "Kartu Informasi Halaman Sementara"
// =============================================================
//
// Komponen ini dipakai oleh halaman placeholder (Customer, Cashier,
// dan Owner) untuk menampilkan sambutan, identitas akun yang login,
// serta daftar fitur yang akan dibangun pada tahap berikutnya.
//
// Kenapa dibuat satu komponen bersama?
// Supaya tidak menulis ulang struktur kartu yang sama di 3 file berbeda.
// =============================================================

import { useAuth } from "../context/AuthContext";
import LogoutButton from "./LogoutButton";

interface PlaceholderRoleSummaryProps {
  /** Judul utama halaman (dirender sebagai <h1>). */
  title: string;
  /** Penjelasan singkat fungsi halaman ini. */
  subtitle: string;
  /** Label tahap pengembangan (misal: "Tahap 1 — Placeholder"). */
  stageBadge: string;
  /** Daftar fitur yang nantinya akan tersedia di halaman ini sesuai PRD. */
  upcomingFeatures: string[];
}

export default function PlaceholderRoleSummary({
  title,
  subtitle,
  stageBadge,
  upcomingFeatures,
}: PlaceholderRoleSummaryProps) {
  const { user } = useAuth();

  return (
    <section className="space-y-6">
      {/* Header Halaman */}
      <div className="rounded-2xl border border-beige bg-white p-6 shadow-xs sm:p-8">
        <span className="inline-flex items-center rounded-full border border-gold/40 bg-ivory px-3 py-1 text-xs font-semibold text-mocha">
          {stageBadge}
        </span>

        <h1 className="mt-4 text-2xl font-bold tracking-tight text-espresso sm:text-3xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-warm-gray sm:text-base">
          {subtitle}
        </p>

        {/* Kartu Identitas User yang Sedang Login + Tombol Logout */}
        {user && (
          <div className="mt-6 rounded-xl border border-beige bg-ivory/70 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-warm-gray">
                Informasi Akun Aktif
              </h2>
              <LogoutButton label={`Keluar (${user.role})`} />
            </div>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-warm-gray">Nama Lengkap</dt>
                <dd className="mt-0.5 font-semibold text-espresso">{user.full_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-warm-gray">Email</dt>
                <dd className="mt-0.5 font-medium text-espresso">{user.email}</dd>
              </div>
              <div>
                <dt className="text-xs text-warm-gray">Peran (Role)</dt>
                <dd className="mt-0.5 inline-flex rounded-md bg-mocha px-2.5 py-0.5 text-xs font-semibold capitalize text-white">
                  {user.role}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </div>

      {/* Daftar Fitur Mendatang Sesuai PRD */}
      <div className="rounded-2xl border border-beige bg-white p-6 shadow-xs sm:p-8">
        <h2 className="text-base font-bold text-espresso">
          Fitur yang Akan Hadir di Halaman Ini
        </h2>
        <p className="mt-1 text-sm text-warm-gray">
          Halaman ini adalah placeholder sementara untuk memverifikasi alur login dan hak akses role.
        </p>
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {upcomingFeatures.map((feature) => (
            <li
              key={feature}
              className="flex items-start gap-2.5 rounded-xl border border-beige/80 bg-ivory/40 px-4 py-3 text-sm text-espresso"
            >
              <span
                className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-gold"
                aria-hidden="true"
              />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
