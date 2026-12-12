// =============================================================
// DASHBOARD OPERASIONAL CASHIER — PRD §5.2 & §10.2
// =============================================================

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toApiError } from "../../api/api-client";
import {
  getOperationalSummaryApi,
  listManageOrdersApi,
  listManagePaymentsApi,
} from "../../api/staff-api";
import { AlertIcon } from "../../components/Icons";
import { useAuth } from "../../context/AuthContext";
import type {
  ManagedPayment,
  OperationalSummary,
  StaffOrder,
} from "../../types/staff";
import { formatJam, formatTanggal } from "../../utils/order-helpers";
import { formatRupiah } from "../../utils/product-helpers";

export default function CashierDashboardPage() {
  const { user } = useAuth();

  const [summary, setSummary] = useState<OperationalSummary | null>(null);
  const [pendingOrders, setPendingOrders] = useState<StaffOrder[]>([]);
  const [pendingCash, setPendingCash] = useState<ManagedPayment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadDashboard = async () => {
      try {
        const [sumRes, ordRes, payRes] = await Promise.all([
          getOperationalSummaryApi(),
          listManageOrdersApi({ status: "pending_confirmation" }),
          listManagePaymentsApi({ status: "pending", method: "cash" }),
        ]);
        if (cancelled) return;
        setSummary(sumRes.data.data ?? null);
        setPendingOrders((ordRes.data.data?.orders ?? []).slice(0, 5));
        setPendingCash((payRes.data.data ?? []).slice(0, 5));
        setLoadError(null);
      } catch (err) {
        if (!cancelled) setLoadError(toApiError(err).message);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void loadDashboard();
    return () => {
      cancelled = true;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Memuat dashboard cashier">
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
            Dashboard Operasional Cashier
          </p>
          <h1 className="mt-1.5 font-serif text-2xl font-medium text-espresso sm:text-3xl">
            Halo, {user?.full_name ?? "Cashier"}
          </h1>
          <p className="mt-1 text-sm text-warm-gray-dark">
            Ringkasan antrean pesanan hari ini, verifikasi pembayaran tunai, dan jadwal pengambilan.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/cashier/orders"
            className="inline-flex min-h-11 items-center rounded-xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory hover:bg-mocha-dark"
          >
            Kelola Semua Pesanan
          </Link>
          <Link
            to="/cashier/payments"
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold text-warm-gray-dark">
              Menunggu Konfirmasi
            </p>
            <p className="mt-2 font-serif text-3xl font-semibold text-mocha">
              {summary.counts_by_status.pending_confirmation}
            </p>
            <p className="mt-1 text-xs text-warm-gray-dark">
              Pesanan siap ditinjau toko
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
              Menunggu konfirmasi kasir
            </p>
          </div>

          <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold text-warm-gray-dark">
              Jadwal Ambil Hari Ini
            </p>
            <p className="mt-2 font-serif text-3xl font-semibold text-espresso">
              {summary.today_pickup_count}
            </p>
            <p className="mt-1 text-xs text-warm-gray-dark">
              Aktif untuk {formatTanggal(summary.today_date)}
            </p>
          </div>

          <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold text-warm-gray-dark">
              Siap Diambil
            </p>
            <p className="mt-2 font-serif text-3xl font-semibold text-success">
              {summary.counts_by_status.ready_for_pickup}
            </p>
            <p className="mt-1 text-xs text-warm-gray-dark">
              Menunggu pengambilan &amp; pelunasan
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Antrean Pembayaran Tunai */}
        <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-beige pb-3">
            <h2 className="text-base font-bold text-espresso">
              Pembayaran Tunai Menunggu Konfirmasi
            </h2>
            <Link
              to="/cashier/payments"
              className="text-xs font-semibold text-mocha hover:underline"
            >
              Lihat semua
            </Link>
          </div>

          {pendingCash.length === 0 ? (
            <p className="mt-4 text-sm text-warm-gray-dark">
              Tidak ada pembayaran tunai yang menunggu verifikasi saat ini.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5 text-xs">
              {pendingCash.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-beige bg-ivory/40 px-4 py-3"
                >
                  <div>
                    <p className="font-mono font-bold text-espresso">
                      {p.order?.order_number ?? p.reference_number}
                    </p>
                    <p className="text-warm-gray-dark">
                      {p.order?.customer?.full_name ?? "Customer"} ·{" "}
                      {p.payment_type === "dp" ? "DP 50%" : "Pelunasan"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-mocha">
                      {formatRupiah(Number(p.amount))}
                    </p>
                    <Link
                      to="/cashier/payments"
                      className="font-semibold text-success hover:underline"
                    >
                      Verifikasi
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Antrean Pesanan Menunggu Konfirmasi */}
        <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-beige pb-3">
            <h2 className="text-base font-bold text-espresso">
              Pesanan Menunggu Konfirmasi
            </h2>
            <Link
              to="/cashier/orders"
              className="text-xs font-semibold text-mocha hover:underline"
            >
              Kelola pesanan
            </Link>
          </div>

          {pendingOrders.length === 0 ? (
            <p className="mt-4 text-sm text-warm-gray-dark">
              Semua pesanan masuk sudah ditindaklanjuti.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5 text-xs">
              {pendingOrders.map((o) => (
                <li
                  key={o.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-beige bg-ivory/40 px-4 py-3"
                >
                  <div>
                    <p className="font-mono font-bold text-espresso">
                      {o.order_number}
                    </p>
                    <p className="text-warm-gray-dark">
                      {o.customer?.full_name ?? "Customer"} · Ambil{" "}
                      {formatTanggal(o.pickup_date)} ({formatJam(o.pickup_time)})
                    </p>
                  </div>
                  <span className="font-bold text-mocha">
                    {Number(o.total_amount) > 0
                      ? formatRupiah(Number(o.total_amount))
                      : "Custom Cake"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
}
