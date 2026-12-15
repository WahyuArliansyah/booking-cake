// =============================================================
// DAFTAR & RIWAYAT PESANAN CUSTOMER — PRD §8 & §10.1
// =============================================================

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toApiError } from "../../api/api-client";
import { getMyOrdersApi } from "../../api/order-api";
import { AlertIcon } from "../../components/Icons";
import type { Order, OrderStatus } from "../../types/order";
import {
  formatJam,
  formatTanggal,
  getPendingCustomerApproval,
  getRemainingReservationText,
  ORDER_STATUS_META,
  ORDER_TYPE_LABEL,
} from "../../utils/order-helpers";
import { formatRupiah } from "../../utils/product-helpers";

type FilterTab =
  | "all"
  | "pending_payment"
  | "pending_confirmation"
  | "active_process"
  | "ready_for_pickup"
  | "completed"
  | "cancelled";

const FILTER_TABS: Array<{ id: FilterTab; label: string }> = [
  { id: "all", label: "Semua" },
  { id: "pending_payment", label: "Menunggu DP" },
  { id: "pending_confirmation", label: "Menunggu Konfirmasi" },
  { id: "active_process", label: "Dikonfirmasi & Diproses" },
  { id: "ready_for_pickup", label: "Siap Diambil" },
  { id: "completed", label: "Selesai" },
  { id: "cancelled", label: "Dibatalkan" },
];

function matchesFilter(status: OrderStatus, filter: FilterTab): boolean {
  if (filter === "all") return true;
  if (filter === "active_process") {
    return status === "confirmed" || status === "in_progress";
  }
  return status === filter;
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const loadOrders = async () => {
      try {
        const { data } = await getMyOrdersApi();
        if (!cancelled) {
          setOrders(data.data ?? []);
          setLoadError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(toApiError(err).message);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void loadOrders();
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const hasPendingPayment = useMemo(
    () =>
      orders.some(
        (o) => o.order_status === "pending_payment" && Boolean(o.reservation_expires_at)
      ),
    [orders]
  );

  useEffect(() => {
    if (!hasPendingPayment) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasPendingPayment]);

  const filteredOrders = useMemo(
    () => orders.filter((o) => matchesFilter(o.order_status, activeFilter)),
    [orders, activeFilter]
  );

  const retryLoad = () => {
    setIsLoading(true);
    setLoadError(null);
    setReloadTick((t) => t + 1);
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 rounded-2xl border border-beige bg-white p-6 shadow-xs sm:flex-row sm:items-end sm:justify-between sm:p-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-mocha">
            Tracking &amp; Riwayat Transaksi
          </p>
          <h1 className="mt-2 font-serif text-2xl font-medium tracking-tight text-espresso sm:text-3xl">
            Pesanan Saya
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-warm-gray-dark">
            Pantau status pembayaran DP 50%, peninjauan Custom Cake, hingga kesiapan
            pengambilan kue Anda di toko.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/catalog"
            className="inline-flex min-h-11 items-center rounded-xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory transition-colors hover:bg-mocha-dark"
          >
            Pesan Kue Katalog
          </Link>
          <Link
            to="/custom-cake"
            className="inline-flex min-h-11 items-center rounded-xl border border-gold px-4 py-2 text-xs font-semibold text-mocha transition-colors hover:bg-ivory"
          >
            Ajukan Custom Cake
          </Link>
        </div>
      </header>

      {/* Filter Status */}
      <div
        role="tablist"
        aria-label="Filter status pesanan"
        className="flex flex-wrap gap-2"
      >
        {FILTER_TABS.map((tab) => {
          const isSelected = activeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveFilter(tab.id)}
              className={`min-h-10 cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                isSelected
                  ? "border-mocha bg-mocha text-ivory"
                  : "border-beige bg-white text-espresso hover:border-gold hover:bg-ivory"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="space-y-4" role="status" aria-label="Memuat daftar pesanan">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-36 animate-pulse rounded-2xl border border-beige bg-white"
            />
          ))}
        </div>
      )}

      {/* Error */}
      {!isLoading && loadError && (
        <div className="rounded-2xl border border-error/30 bg-white p-8 text-center shadow-xs">
          <AlertIcon className="mx-auto h-9 w-9 text-error" />
          <p className="mt-3 text-sm font-semibold text-espresso">{loadError}</p>
          <button
            type="button"
            onClick={retryLoad}
            className="mt-4 inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-mocha px-5 py-2 text-xs font-semibold text-ivory hover:bg-mocha-dark"
          >
            Coba Muat Ulang
          </button>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !loadError && filteredOrders.length === 0 && (
        <div className="rounded-2xl border border-dashed border-beige bg-white p-10 text-center">
          <h2 className="font-serif text-xl font-semibold text-espresso">
            {orders.length === 0
              ? "Belum ada pesanan yang dibuat"
              : "Tidak ada pesanan pada status ini"}
          </h2>
          <p className="mt-2 text-sm text-warm-gray-dark">
            {orders.length === 0
              ? "Mulai jelajahi katalog kue Ready Stock & Pre-order atau ajukan desain Custom Cake impian Anda."
              : "Coba pilih tab status lain untuk melihat pesanan Anda lainnya."}
          </p>
          {orders.length === 0 && (
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/catalog"
                className="inline-flex min-h-11 items-center rounded-xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory hover:bg-mocha-dark"
              >
                Jelajahi Katalog
              </Link>
              <Link
                to="/custom-cake"
                className="inline-flex min-h-11 items-center rounded-xl border border-mocha/40 px-5 py-2.5 text-sm font-semibold text-mocha hover:bg-ivory"
              >
                Ajukan Custom Cake
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Daftar Pesanan */}
      {!isLoading && !loadError && filteredOrders.length > 0 && (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const statusMeta = ORDER_STATUS_META[order.order_status];
            const items = order.order_items ?? [];
            const pendingApproval = getPendingCustomerApproval(order);
            const orderPayments = order.payments ?? [];
            const dpPaid = orderPayments.some(
              (p) => p.payment_type === "dp" && p.payment_status === "paid"
            );
            const pendingCashDp = orderPayments.some(
              (p) =>
                p.payment_type === "dp" &&
                p.payment_method === "cash" &&
                p.payment_status === "pending"
            );
            const countdown =
              order.order_status === "pending_payment" && !dpPaid
                ? getRemainingReservationText(order.reservation_expires_at, nowMs)
                : null;
            const totalQty = items.reduce((sum, i) => sum + i.quantity, 0);
            const uniqueTypes = [...new Set(items.map((i) => ORDER_TYPE_LABEL[i.order_type]))];

            return (
              <article
                key={order.id}
                className="rounded-2xl border border-beige bg-white p-5 shadow-xs transition-colors hover:border-gold sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-beige/70 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-espresso">
                        {order.order_number}
                      </span>
                      {uniqueTypes.map((typeLabel) => (
                        <span
                          key={typeLabel}
                          className="rounded-md bg-ivory px-2 py-0.5 text-[11px] font-semibold text-mocha"
                        >
                          {typeLabel}
                        </span>
                      ))}
                    </div>
                    <p className="mt-1 text-xs text-warm-gray-dark">
                      Jadwal ambil: <strong className="text-espresso">{formatTanggal(order.pickup_date)}</strong> ·{" "}
                      {formatJam(order.pickup_time)} WIB
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}
                  >
                    {statusMeta.label}
                  </span>
                </div>

                {/* Sorotan khusus jika Custom Cake sudah dapat penawaran harga Owner */}
                {pendingApproval && (
                  <div className="mt-4 rounded-xl border border-success/40 bg-success/[0.08] px-4 py-3 text-xs text-espresso">
                    <strong className="text-success">
                      Penawaran Harga Tersedia ({formatRupiah(Number(pendingApproval.proposed_price))}/pcs):
                    </strong>{" "}
                    Owner telah menyetujui pengajuan Custom Cake Anda. Buka detail pesanan untuk
                    menyetujui penawaran dan lanjut ke pembayaran DP 50%.
                  </div>
                )}

                {/* Sorotan khusus jika customer memilih Tunai DP dan menunggu konfirmasi kasir */}
                {order.order_status === "pending_payment" && pendingCashDp && !dpPaid && (
                  <div className="mt-4 rounded-xl border border-info/40 bg-info/[0.08] px-4 py-3 text-xs text-espresso">
                    <strong className="text-info">Menunggu Konfirmasi Tunai di Kasir:</strong>{" "}
                    Anda memilih metode Tunai di Toko. Status akan berubah setelah Cashier
                    mengonfirmasi penerimaan uang tunai Anda.
                  </div>
                )}

                {/* Sorotan countdown reservasi 30 menit */}
                {countdown && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning/[0.08] px-4 py-2.5 text-xs text-espresso">
                    <span>Batas waktu reservasi DP 50%:</span>
                    <strong className="font-mono text-sm text-warning">
                      {countdown.label}
                    </strong>
                  </div>
                )}

                <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="space-y-1 text-xs text-warm-gray-dark">
                    <p className="font-semibold text-espresso">
                      {items.length > 0
                        ? items
                            .map(
                              (i) =>
                                `${i.product_name_snapshot}${
                                  i.variant_snapshot?.variant_name
                                    ? ` (${i.variant_snapshot.variant_name})`
                                    : ""
                                } × ${i.quantity}`
                            )
                            .join(", ")
                        : "Detail item"}
                    </p>
                    <p>Total item: {totalQty} pcs</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
                    <div className="text-left sm:text-right">
                      {Number(order.total_amount) > 0 ? (
                        <>
                          <p className="text-xs text-warm-gray-dark">
                            Total {formatRupiah(Number(order.total_amount))}
                          </p>
                          <p className="text-sm font-bold text-mocha">
                            DP 50%: {formatRupiah(Number(order.dp_amount))}
                          </p>
                        </>
                      ) : (
                        <p className="text-xs font-semibold text-mocha">
                          Menunggu penawaran harga Owner
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {order.order_status === "pending_payment" &&
                        !dpPaid &&
                        Number(order.dp_amount) > 0 && (
                          <Link
                            to={`/orders/${order.id}/payment`}
                            className="inline-flex min-h-11 items-center rounded-xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory transition-colors hover:bg-mocha-dark"
                          >
                            {pendingCashDp ? "Lihat / Ubah Bayar" : "Bayar DP"}
                          </Link>
                        )}
                      <Link
                        to={`/orders/${order.id}`}
                        className="inline-flex min-h-11 items-center rounded-xl border border-mocha px-4 py-2 text-xs font-semibold text-mocha transition-colors hover:bg-mocha hover:text-ivory"
                      >
                        Lihat Detail
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
