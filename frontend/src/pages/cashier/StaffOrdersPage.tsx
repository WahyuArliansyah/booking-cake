// =============================================================
// DAFTAR & KELOLA PESANAN OPERASIONAL (CASHIER & OWNER)
// Sesuai PRD §10.2 & §10.3
// =============================================================

import { useCallback, useEffect, useState } from "react";
import { toApiError } from "../../api/api-client";
import {
  listManageOrdersApi,
  releaseExpiredOrdersApi,
} from "../../api/staff-api";
import { AlertIcon, CheckCircleIcon } from "../../components/Icons";
import StaffOrderDetailDialog from "../../components/staff/StaffOrderDetailDialog";
import type { OrderStatus, OrderType } from "../../types/order";
import type { OrderCountsByStatus, StaffOrder } from "../../types/staff";
import {
  formatJam,
  formatTanggal,
  ORDER_STATUS_META,
  ORDER_TYPE_LABEL,
} from "../../utils/order-helpers";
import { formatRupiah } from "../../utils/product-helpers";

interface StaffOrdersPageProps {
  panelMode?: "cashier" | "owner";
}

const STATUS_TABS: Array<{ id: "" | OrderStatus; label: string }> = [
  { id: "", label: "Semua" },
  { id: "pending_confirmation", label: "Menunggu Konfirmasi" },
  { id: "pending_payment", label: "Menunggu DP" },
  { id: "confirmed", label: "Dikonfirmasi" },
  { id: "in_progress", label: "Diproses" },
  { id: "ready_for_pickup", label: "Siap Diambil" },
  { id: "completed", label: "Selesai" },
  { id: "cancelled", label: "Dibatalkan" },
];

export default function StaffOrdersPage({
  panelMode = "cashier",
}: StaffOrdersPageProps) {
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [counts, setCounts] = useState<OrderCountsByStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<"" | OrderStatus>("");
  const [pickupDateFilter, setPickupDateFilter] = useState("");
  const [orderTypeFilter, setOrderTypeFilter] = useState<"" | OrderType>("");
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [isReleasingExpired, setIsReleasingExpired] = useState(false);

  const fetchOrders = useCallback(async () => {
    try {
      const { data } = await listManageOrdersApi({
        status: statusFilter || undefined,
        pickup_date: pickupDateFilter || undefined,
        order_type: orderTypeFilter || undefined,
        search: searchQuery.trim() || undefined,
      });

      const payload = data.data;
      setOrders(payload?.orders ?? []);
      setCounts(payload?.counts_by_status ?? null);
      setLoadError(null);
    } catch (err) {
      setLoadError(toApiError(err).message);
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, pickupDateFilter, orderTypeFilter, searchQuery]);

  useEffect(() => {
    let cancelled = false;
    const loadInitial = async () => {
      try {
        const { data } = await listManageOrdersApi({
          status: statusFilter || undefined,
          pickup_date: pickupDateFilter || undefined,
          order_type: orderTypeFilter || undefined,
          search: searchQuery.trim() || undefined,
        });
        if (cancelled) return;
        const payload = data.data;
        setOrders(payload?.orders ?? []);
        setCounts(payload?.counts_by_status ?? null);
        setLoadError(null);
      } catch (err) {
        if (!cancelled) setLoadError(toApiError(err).message);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [statusFilter, pickupDateFilter, orderTypeFilter, searchQuery]);

  const selectedOrder =
    orders.find((o) => o.id === selectedOrderId) ?? null;

  const handleReleaseExpired = async () => {
    if (isReleasingExpired) return;
    setIsReleasingExpired(true);
    setFeedbackMessage(null);
    try {
      const { data } = await releaseExpiredOrdersApi();
      const releasedCount = data.data?.released_count ?? 0;
      setFeedbackMessage(
        releasedCount > 0
          ? `${releasedCount} pesanan yang melewati batas waktu 30 menit berhasil dilepas.`
          : "Tidak ada pesanan kedaluwarsa saat ini."
      );
      await fetchOrders();
    } catch (err) {
      setLoadError(toApiError(err).message);
    } finally {
      setIsReleasingExpired(false);
    }
  };

  const handleResetFilters = () => {
    setStatusFilter("");
    setPickupDateFilter("");
    setOrderTypeFilter("");
    setSearchQuery("");
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 rounded-2xl border border-beige bg-white p-6 shadow-xs sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-mocha">
            {panelMode === "owner" ? "Panel Owner · Operasional" : "Panel Cashier · Operasional"}
          </p>
          <h1 className="mt-1.5 font-serif text-2xl font-medium tracking-tight text-espresso sm:text-3xl">
            Manajemen Pesanan
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-warm-gray-dark">
            Pantau pesanan masuk, konfirmasi DP &amp; pelunasan tunai, serta perbarui
            tahapan produksi hingga siap diambil.
          </p>
        </div>

        <button
          type="button"
          disabled={isReleasingExpired}
          onClick={() => void handleReleaseExpired()}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-gold bg-ivory px-4 py-2 text-xs font-semibold text-mocha transition-colors hover:bg-beige/60 disabled:opacity-60"
        >
          {isReleasingExpired
            ? "Memeriksa..."
            : "Lepas Reservasi Kedaluwarsa"}
        </button>
      </header>

      {feedbackMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-2xl border border-success/40 bg-success/[0.08] px-4 py-3 text-sm text-espresso"
        >
          <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-success" />
          <span>{feedbackMessage}</span>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-error/40 bg-error/[0.08] px-4 py-3 text-sm text-espresso"
        >
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-error" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Filter Tab Status */}
      <div
        role="tablist"
        aria-label="Filter status pesanan"
        className="flex flex-wrap gap-2"
      >
        {STATUS_TABS.map((tab) => {
          const isSelected = statusFilter === tab.id;
          const badgeCount =
            tab.id === ""
              ? counts
                ? Object.values(counts).reduce((a, b) => a + b, 0)
                : null
              : counts?.[tab.id] ?? null;

          return (
            <button
              key={tab.id || "all"}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setStatusFilter(tab.id)}
              className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                isSelected
                  ? "border-mocha bg-mocha text-ivory"
                  : "border-beige bg-white text-espresso hover:border-gold hover:bg-ivory"
              }`}
            >
              <span>{tab.label}</span>
              {badgeCount !== null && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    isSelected
                      ? "bg-white/20 text-ivory"
                      : "bg-ivory text-mocha"
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Filter Bar Pencarian, Tanggal & Jenis */}
      <div className="grid gap-3 rounded-2xl border border-beige bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4">
        <search className="sm:col-span-2 lg:col-span-1">
          <label htmlFor="staff-order-search" className="mb-1 block text-xs font-semibold text-espresso">
            Cari Pesanan / Customer
          </label>
          <input
            id="staff-order-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="No. order, nama, email, HP..."
            className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3.5 text-sm text-espresso placeholder:text-warm-gray"
          />
        </search>

        <div>
          <label htmlFor="staff-order-date" className="mb-1 block text-xs font-semibold text-espresso">
            Tanggal Ambil
          </label>
          <input
            id="staff-order-date"
            type="date"
            value={pickupDateFilter}
            onChange={(e) => setPickupDateFilter(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3.5 text-sm text-espresso"
          />
        </div>

        <div>
          <label htmlFor="staff-order-type" className="mb-1 block text-xs font-semibold text-espresso">
            Jenis Pesanan
          </label>
          <select
            id="staff-order-type"
            value={orderTypeFilter}
            onChange={(e) => setOrderTypeFilter(e.target.value as "" | OrderType)}
            className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3.5 text-sm text-espresso"
          >
            <option value="">Semua Jenis</option>
            <option value="ready_stock">Ready Stock</option>
            <option value="preorder">Pre-order</option>
            <option value="custom">Custom Cake</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="button"
            onClick={handleResetFilters}
            className="min-h-11 w-full cursor-pointer rounded-xl border border-beige px-4 py-2 text-xs font-semibold text-espresso hover:bg-ivory"
          >
            Reset Filter
          </button>
        </div>
      </div>

      {/* Tabel Responsif Pesanan */}
      <div className="overflow-hidden rounded-2xl border border-beige bg-white shadow-xs">
        {isLoading ? (
          <div className="space-y-3 p-6" role="status" aria-label="Memuat daftar pesanan">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-14 animate-pulse rounded-xl bg-ivory" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="p-10 text-center">
            <h2 className="font-serif text-xl font-semibold text-espresso">
              Tidak ada pesanan yang cocok
            </h2>
            <p className="mt-1.5 text-sm text-warm-gray-dark">
              Coba ubah tab status atau bersihkan filter pencarian Anda.
            </p>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="staff-orders-table-caption"
            className="responsive-table-wrapper"
          >
            <table className="responsive-table w-full border-collapse text-left text-sm">
              <caption id="staff-orders-table-caption" className="sr-only">
                Daftar pesanan masuk operasional toko
              </caption>
              <thead>
                <tr className="border-b border-beige bg-ivory/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-warm-gray-dark">
                  <th scope="col" className="px-5 py-3">No. Pesanan</th>
                  <th scope="col" className="px-4 py-3">Customer</th>
                  <th scope="col" className="px-4 py-3">Item &amp; Jenis</th>
                  <th scope="col" className="px-4 py-3">Jadwal Ambil</th>
                  <th scope="col" className="px-4 py-3">Total &amp; Bayar</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="w-px whitespace-nowrap px-5 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-beige/70">
                {orders.map((order) => {
                  const statusMeta = ORDER_STATUS_META[order.order_status];
                  const items = order.order_items ?? [];
                  const payments = order.payments ?? [];
                  const dpPaid = payments.some(
                    (p) => p.payment_type === "dp" && p.payment_status === "paid"
                  );
                  const finalPaid = payments.some(
                    (p) => p.payment_type === "final" && p.payment_status === "paid"
                  );
                  const hasPendingCash = payments.some(
                    (p) => p.payment_method === "cash" && p.payment_status === "pending"
                  );
                  const uniqueTypes = [
                    ...new Set(items.map((i) => ORDER_TYPE_LABEL[i.order_type])),
                  ];

                  return (
                    <tr key={order.id} className="hover:bg-ivory/40">
                      <th scope="row" className="px-5 py-4 text-left font-mono text-xs font-bold text-espresso">
                        <div>{order.order_number}</div>
                        <div className="mt-1 flex flex-wrap gap-1 font-sans">
                          {uniqueTypes.map((label) => (
                            <span
                              key={label}
                              className="rounded bg-ivory px-1.5 py-0.5 text-[10px] font-semibold text-mocha"
                            >
                              {label}
                            </span>
                          ))}
                        </div>
                      </th>

                      <td data-label="Customer" className="px-4 py-4 text-xs">
                        <p className="font-semibold text-espresso">
                          {order.customer?.full_name ?? "Customer"}
                        </p>
                        <p className="text-warm-gray-dark">
                          {order.customer?.phone || order.customer?.email || "-"}
                        </p>
                      </td>

                      <td data-label="Item" className="max-w-xs px-4 py-4 text-xs text-espresso">
                        <p className="line-clamp-2">
                          {items.map((i) => `${i.product_name_snapshot} ×${i.quantity}`).join(", ") ||
                            "-"}
                        </p>
                      </td>

                      <td data-label="Jadwal Ambil" className="px-4 py-4 text-xs">
                        <p className="font-semibold text-espresso">
                          {formatTanggal(order.pickup_date)}
                        </p>
                        <p className="text-warm-gray-dark">
                          {formatJam(order.pickup_time)} WIB
                        </p>
                      </td>

                      <td data-label="Pembayaran" className="px-4 py-4 text-xs">
                        <p className="font-bold text-espresso">
                          {Number(order.total_amount) > 0
                            ? formatRupiah(Number(order.total_amount))
                            : "Menunggu harga"}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {hasPendingCash && (
                            <span className="rounded bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold text-warning">
                              Tunai Pending
                            </span>
                          )}
                          {dpPaid && (
                            <span className="rounded bg-success/15 px-1.5 py-0.5 text-[10px] font-semibold text-success">
                              {finalPaid ? "Lunas 100%" : "DP Lunas"}
                            </span>
                          )}
                        </div>
                      </td>

                      <td data-label="Status" className="px-4 py-4">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>

                      <td data-label="Aksi" className="w-px whitespace-nowrap px-5 py-4 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(order.id)}
                          className="min-h-10 cursor-pointer rounded-xl border border-mocha px-3.5 py-1.5 text-xs font-semibold text-mocha transition-colors hover:bg-mocha hover:text-ivory"
                        >
                          Kelola
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <StaffOrderDetailDialog
        order={selectedOrder}
        onClose={() => setSelectedOrderId(null)}
        onOrderUpdated={(updated, msg) => {
          setOrders((prev) =>
            prev.map((o) => (o.id === updated.id ? updated : o))
          );
          setFeedbackMessage(msg);
          void fetchOrders();
        }}
        onReloadRequired={async (msg) => {
          setFeedbackMessage(msg);
          await fetchOrders();
        }}
      />
    </section>
  );
}
