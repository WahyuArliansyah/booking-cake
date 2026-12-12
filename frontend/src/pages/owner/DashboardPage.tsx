// =============================================================
// DASHBOARD OWNER — PRD §4.3 & §10.3
// =============================================================

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toApiError } from "../../api/api-client";
import { getOperationalSummaryApi } from "../../api/staff-api";
import { AlertIcon } from "../../components/Icons";
import { useAuth } from "../../context/AuthContext";
import type { OperationalSummary } from "../../types/staff";
import { formatTanggal, ORDER_STATUS_META } from "../../utils/order-helpers";

export default function OwnerDashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<OperationalSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadSummary = async () => {
      try {
        const { data } = await getOperationalSummaryApi();
        if (!cancelled) {
          setSummary(data.data ?? null);
          setLoadError(null);
        }
      } catch (err) {
        if (!cancelled) setLoadError(toApiError(err).message);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void loadSummary();
    return () => {
      cancelled = true;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Memuat dashboard owner">
        <div className="h-28 animate-pulse rounded-2xl border border-beige bg-white" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl border border-beige bg-white" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 rounded-2xl border border-beige bg-white p-6 shadow-xs sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-mocha">
            Panel Kendali Owner
          </p>
          <h1 className="mt-1.5 font-serif text-2xl font-medium text-espresso sm:text-3xl">
            Halo, {user?.full_name ?? "Owner"}
          </h1>
          <p className="mt-1 text-sm text-warm-gray-dark">
            Pantau operasional pesanan, verifikasi pembayaran, katalog produk, dan
            kapasitas produksi toko.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/owner/orders"
            className="inline-flex min-h-11 items-center rounded-xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory hover:bg-mocha-dark"
          >
            Manajemen Pesanan
          </Link>
          <Link
            to="/owner/payments"
            className="inline-flex min-h-11 items-center rounded-xl border border-gold px-4 py-2 text-xs font-semibold text-mocha hover:bg-ivory"
          >
            Verifikasi Pembayaran
          </Link>
        </div>
      </header>

      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-error/40 bg-error/[0.08] px-4 py-3 text-sm text-espresso"
        >
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-error" />
          <span>{loadError}</span>
        </div>
      )}

      {summary && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold text-warm-gray-dark">
                Total Pesanan Tercatat
              </p>
              <p className="mt-2 font-serif text-3xl font-semibold text-espresso">
                {summary.total_orders}
              </p>
              <p className="mt-1 text-xs text-warm-gray-dark">
                Seluruh riwayat transaksi
              </p>
            </div>

            <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold text-warm-gray-dark">
                Menunggu Konfirmasi
              </p>
              <p className="mt-2 font-serif text-3xl font-semibold text-mocha">
                {summary.counts_by_status.pending_confirmation}
              </p>
              <p className="mt-1 text-xs text-warm-gray-dark">
                Termasuk {summary.pending_custom_reviews_count} pengajuan Custom Cake
              </p>
            </div>

            <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold text-warm-gray-dark">
                Tunai Perlu Verifikasi
              </p>
              <p className="mt-2 font-serif text-3xl font-semibold text-warning">
                {summary.pending_cash_payments_count}
              </p>
              <p className="mt-1 text-xs text-warm-gray-dark">
                Antrean konfirmasi kasir
              </p>
            </div>

            <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold text-warm-gray-dark">
                Jadwal Ambil Hari Ini
              </p>
              <p className="mt-2 font-serif text-3xl font-semibold text-success">
                {summary.today_pickup_count}
              </p>
              <p className="mt-1 text-xs text-warm-gray-dark">
                {formatTanggal(summary.today_date)}
              </p>
            </div>
          </div>

          {/* Distribusi Status Pesanan */}
          <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
            <h2 className="text-base font-bold text-espresso">
              Ringkasan Status Pesanan
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-7">
              {(
                Object.keys(summary.counts_by_status) as Array<
                  keyof typeof summary.counts_by_status
                >
              ).map((statusKey) => {
                const meta = ORDER_STATUS_META[statusKey];
                return (
                  <div
                    key={statusKey}
                    className="rounded-xl border border-beige bg-ivory/40 p-3.5"
                  >
                    <p className="text-[11px] font-semibold text-warm-gray-dark">
                      {meta.label}
                    </p>
                    <p className="mt-1 font-serif text-2xl font-semibold text-espresso">
                      {summary.counts_by_status[statusKey]}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* Akses Cepat Modul Owner */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            to: "/owner/orders",
            title: "Manajemen Pesanan",
            desc: "Konfirmasi, ubah status proses, & pantau semua pesanan.",
          },
          {
            to: "/owner/payments",
            title: "Verifikasi & Koreksi Bayar",
            desc: "Konfirmasi tunai dan koreksi transaksi pembayaran.",
          },
          {
            to: "/owner/products",
            title: "Manajemen Produk & Stok",
            desc: "Kelola katalog kue, varian, harga, & stok Ready Stock.",
          },
          {
            to: "/owner/capacity",
            title: "Kapasitas Produksi",
            desc: "Atur slot tanggal & kuota Pre-order / Custom Cake.",
          },
        ].map((card) => (
          <Link
            key={card.to}
            to={card.to}
            className="rounded-2xl border border-beige bg-white p-5 shadow-xs transition-colors hover:border-gold hover:bg-ivory/40"
          >
            <h3 className="text-sm font-bold text-espresso">{card.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-warm-gray-dark">
              {card.desc}
            </p>
          </Link>
        ))}
      </section>
    </section>
  );
}
