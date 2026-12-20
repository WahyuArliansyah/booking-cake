// =============================================================
// LAPORAN PENJUALAN & TRANSAKSI (KHUSUS OWNER)
// Sesuai PRD §4.3, §10.3, §11 FR-15, & §12.3
// =============================================================

import { useEffect, useState } from "react";
import { toApiError } from "../../api/api-client";
import { getSalesReportApi } from "../../api/report-api";
import { AlertIcon } from "../../components/Icons";
import type { OrderType } from "../../types/order";
import type { SalesReportResult } from "../../types/report";
import {
  formatDateTime,
  formatTanggal,
  ORDER_STATUS_META,
  ORDER_TYPE_LABEL,
} from "../../utils/order-helpers";
import { formatRupiah } from "../../utils/product-helpers";

function toDateInputString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getDefaultMonthRange(): { from: string; to: string } {
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  return {
    from: toDateInputString(firstDay),
    to: toDateInputString(now),
  };
}

/** Escape nilai CSV sekaligus mencegah formula injection di spreadsheet. */
function csvCell(value: string | number): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function ReportsPage() {
  const defaultRange = getDefaultMonthRange();

  const [fromDate, setFromDate] = useState(defaultRange.from);
  const [toDate, setToDate] = useState(defaultRange.to);
  const [orderType, setOrderType] = useState<"" | OrderType>("");

  const [report, setReport] = useState<SalesReportResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadReport = async () => {
      setLoadError(null);
      try {
        const { data } = await getSalesReportApi({
          from: fromDate || undefined,
          to: toDate || undefined,
          order_type: orderType || undefined,
        });
        if (!cancelled) {
          setReport(data.data ?? null);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(toApiError(err).message);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void loadReport();
    return () => {
      cancelled = true;
    };
  }, [fromDate, toDate, orderType]);

  const applyPreset = (preset: "7d" | "30d" | "month" | "all") => {
    setIsLoading(true);
    if (preset === "all") {
      setFromDate("");
      setToDate("");
      return;
    }
    const now = new Date();
    const end = toDateInputString(now);
    if (preset === "month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      setFromDate(toDateInputString(start));
      setToDate(end);
      return;
    }
    const daysBack = preset === "7d" ? 6 : 29;
    const start = new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000);
    setFromDate(toDateInputString(start));
    setToDate(end);
  };

  const handleExportCsv = () => {
    if (!report || report.transactions.length === 0) return;

    const headers = [
      "No. Pesanan",
      "Tanggal Transaksi",
      "Tanggal Ambil",
      "Customer",
      "Jenis Pesanan",
      "Item",
      "Status Pesanan",
      "Total Pesanan (IDR)",
      "Sudah Dibayar (IDR)",
      "Sisa Tagihan (IDR)",
    ];

    const rows = report.transactions.map((t) => [
      csvCell(t.order_number),
      csvCell(t.created_at.slice(0, 10)),
      csvCell(t.pickup_date),
      csvCell(t.customer_name),
      csvCell(t.order_types.map((ot) => ORDER_TYPE_LABEL[ot]).join(" + ")),
      csvCell(t.items_summary),
      csvCell(ORDER_STATUS_META[t.order_status]?.label ?? t.order_status),
      csvCell(t.total_amount),
      csvCell(t.paid_amount),
      csvCell(t.remaining_amount),
    ]);

    const csvContent =
      "\uFEFF" +
      [headers.map(csvCell).join(","), ...rows.map((r) => r.join(","))].join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const periodLabel = `${fromDate || "awal"}_${toDate || "sekarang"}`;
    link.href = url;
    link.download = `laporan-penjualan-booking-cake-${periodLabel}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const summary = report?.summary;
  const maxMethodAmount = report
    ? Math.max(
        1,
        report.by_payment_method.bank.amount,
        report.by_payment_method.va.amount,
        report.by_payment_method.cash.amount
      )
    : 1;
  const maxTypeRevenue = report
    ? Math.max(
        1,
        report.by_order_type.ready_stock.revenue,
        report.by_order_type.preorder.revenue,
        report.by_order_type.custom.revenue
      )
    : 1;

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 rounded-2xl border border-beige bg-white p-6 shadow-xs sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-mocha">
            Panel Owner · Keuangan &amp; Analisis
          </p>
          <h1 className="mt-1.5 font-serif text-2xl font-medium tracking-tight text-espresso sm:text-3xl">
            Laporan Penjualan
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-warm-gray-dark">
            Ringkasan pemasukan, performa jenis pesanan, produk terlaris, serta rincian
            transaksi berdasarkan periode tanggal.
          </p>
        </div>

        <button
          type="button"
          disabled={!report || report.transactions.length === 0}
          onClick={handleExportCsv}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-mocha bg-ivory px-4 py-2 text-xs font-semibold text-mocha transition-colors hover:bg-mocha hover:text-ivory disabled:cursor-not-allowed disabled:opacity-45"
        >
          Ekspor CSV
        </button>
      </header>

      {/* Filter Periode & Jenis Pesanan */}
      <div className="space-y-4 rounded-2xl border border-beige bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold text-warm-gray-dark">
            Periode cepat:
          </span>
          {(
            [
              { id: "7d", label: "7 Hari Terakhir" },
              { id: "30d", label: "30 Hari Terakhir" },
              { id: "month", label: "Bulan Ini" },
              { id: "all", label: "Semua Waktu" },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className="min-h-9 cursor-pointer rounded-full border border-beige bg-ivory/60 px-3.5 py-1 text-xs font-semibold text-espresso transition-colors hover:border-gold hover:bg-ivory"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="report-from"
              className="mb-1 block text-xs font-semibold text-espresso"
            >
              Dari Tanggal
            </label>
            <input
              id="report-from"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setIsLoading(true);
                setFromDate(e.target.value);
              }}
              className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3.5 text-sm text-espresso"
            />
          </div>

          <div>
            <label
              htmlFor="report-to"
              className="mb-1 block text-xs font-semibold text-espresso"
            >
              Sampai Tanggal
            </label>
            <input
              id="report-to"
              type="date"
              value={toDate}
              onChange={(e) => {
                setIsLoading(true);
                setToDate(e.target.value);
              }}
              className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3.5 text-sm text-espresso"
            />
          </div>

          <div>
            <label
              htmlFor="report-order-type"
              className="mb-1 block text-xs font-semibold text-espresso"
            >
              Filter Jenis Pesanan
            </label>
            <select
              id="report-order-type"
              value={orderType}
              onChange={(e) => {
                setIsLoading(true);
                setOrderType(e.target.value as "" | OrderType);
              }}
              className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3.5 text-sm text-espresso"
            >
              <option value="">Semua Jenis</option>
              <option value="ready_stock">Ready Stock</option>
              <option value="preorder">Pre-order</option>
              <option value="custom">Custom Cake</option>
            </select>
          </div>
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-error/40 bg-error/[0.08] px-4 py-3 text-sm text-espresso"
        >
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-error" />
          <span>{loadError}</span>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4" role="status" aria-label="Memuat laporan penjualan">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 animate-pulse rounded-2xl border border-beige bg-white"
              />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-2xl border border-beige bg-white" />
        </div>
      ) : (
        report &&
        summary && (
          <>
            {/* 4 Kartu Metrik Utama */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold text-warm-gray-dark">
                  Pemasukan Diterima
                </p>
                <p className="mt-2 font-serif text-2xl font-semibold text-success sm:text-3xl">
                  {formatRupiah(summary.total_cash_received)}
                </p>
                <p className="mt-1.5 text-[11px] text-warm-gray-dark">
                  DP: {formatRupiah(summary.dp_received)} · Pelunasan:{" "}
                  {formatRupiah(summary.final_received)}
                </p>
              </div>

              <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold text-warm-gray-dark">
                  Nilai Pesanan Aktif
                </p>
                <p className="mt-2 font-serif text-2xl font-semibold text-espresso sm:text-3xl">
                  {formatRupiah(summary.gross_order_value)}
                </p>
                <p className="mt-1.5 text-[11px] text-warm-gray-dark">
                  {summary.active_orders} pesanan aktif · Rata-rata{" "}
                  {formatRupiah(summary.average_order_value)}
                </p>
              </div>

              <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold text-warm-gray-dark">
                  Sisa Tagihan Belum Lunas
                </p>
                <p className="mt-2 font-serif text-2xl font-semibold text-warning sm:text-3xl">
                  {formatRupiah(summary.outstanding_receivable)}
                </p>
                <p className="mt-1.5 text-[11px] text-warm-gray-dark">
                  Menunggu DP atau pelunasan saat ambil
                </p>
              </div>

              <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold text-warm-gray-dark">
                  Status Penyelesaian
                </p>
                <p className="mt-2 font-serif text-2xl font-semibold text-mocha sm:text-3xl">
                  {summary.completed_orders}{" "}
                  <span className="font-sans text-sm font-normal text-warm-gray-dark">
                    / {summary.total_orders} total
                  </span>
                </p>
                <p className="mt-1.5 text-[11px] text-warm-gray-dark">
                  Dibatalkan: {summary.cancelled_orders} pesanan
                </p>
              </div>
            </div>

            {/* Rincian Metode Pembayaran & Jenis Pesanan */}
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
                <h2 className="text-base font-bold text-espresso">
                  Pemasukan per Metode Pembayaran
                </h2>
                <div className="mt-4 space-y-4">
                  {(
                    [
                      {
                        key: "bank",
                        label: "Transfer Bank BCA (Simulasi)",
                        data: report.by_payment_method.bank,
                      },
                      {
                        key: "va",
                        label: "Virtual Account (Simulasi)",
                        data: report.by_payment_method.va,
                      },
                      {
                        key: "cash",
                        label: "Tunai di Toko",
                        data: report.by_payment_method.cash,
                      },
                    ] as const
                  ).map((row) => {
                    const widthPct = Math.round(
                      (row.data.amount / maxMethodAmount) * 100
                    );
                    return (
                      <div key={row.key} className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-espresso">
                            {row.label} ({row.data.count}×)
                          </span>
                          <span className="font-bold text-mocha">
                            {formatRupiah(row.data.amount)}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-ivory">
                          <div
                            className="h-full rounded-full bg-mocha transition-all"
                            style={{ width: `${row.data.amount > 0 ? Math.max(4, widthPct) : 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
                <h2 className="text-base font-bold text-espresso">
                  Penjualan per Jenis Pesanan
                </h2>
                <div className="mt-4 space-y-4">
                  {(
                    [
                      {
                        key: "ready_stock",
                        label: "Ready Stock",
                        data: report.by_order_type.ready_stock,
                      },
                      {
                        key: "preorder",
                        label: "Pre-order",
                        data: report.by_order_type.preorder,
                      },
                      {
                        key: "custom",
                        label: "Custom Cake",
                        data: report.by_order_type.custom,
                      },
                    ] as const
                  ).map((row) => {
                    const widthPct = Math.round(
                      (row.data.revenue / maxTypeRevenue) * 100
                    );
                    return (
                      <div key={row.key} className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-espresso">
                            {row.label} · {row.data.quantity} pcs ({row.data.orders_count}{" "}
                            order)
                          </span>
                          <span className="font-bold text-mocha">
                            {formatRupiah(row.data.revenue)}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-ivory">
                          <div
                            className="h-full rounded-full bg-gold transition-all"
                            style={{ width: `${row.data.revenue > 0 ? Math.max(4, widthPct) : 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Produk Terlaris & Rekap Harian */}
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
                <h2 className="text-base font-bold text-espresso">
                  Produk Terlaris
                </h2>
                {report.top_products.length === 0 ? (
                  <p className="mt-3 text-sm text-warm-gray-dark">
                    Belum ada data produk terjual pada periode ini.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-beige/70 text-xs">
                    {report.top_products.map((prod, idx) => (
                      <li
                        key={prod.product_name}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-espresso">
                            {idx + 1}. {prod.product_name}
                          </p>
                          <p className="text-warm-gray-dark">
                            {prod.quantity} kue terjual · {prod.orders_count} pesanan
                          </p>
                        </div>
                        <span className="shrink-0 font-bold text-mocha">
                          {formatRupiah(prod.revenue)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
                <h2 className="text-base font-bold text-espresso">
                  Rekap Penjualan Harian
                </h2>
                {report.daily_breakdown.length === 0 ? (
                  <p className="mt-3 text-sm text-warm-gray-dark">
                    Belum ada penjualan harian tercatat pada periode ini.
                  </p>
                ) : (
                  <ul className="mt-4 max-h-72 divide-y divide-beige/70 overflow-y-auto pr-1 text-xs">
                    {report.daily_breakdown.map((d) => (
                      <li
                        key={d.date}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div>
                          <p className="font-semibold text-espresso">
                            {formatTanggal(d.date)}
                          </p>
                          <p className="text-warm-gray-dark">
                            {d.orders_count} pesanan aktif
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-mocha">
                            {formatRupiah(d.gross_amount)}
                          </p>
                          <p className="text-[11px] text-success">
                            Masuk: {formatRupiah(d.paid_amount)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {/* Tabel Rincian Transaksi */}
            <div className="overflow-hidden rounded-2xl border border-beige bg-white shadow-xs">
              <div className="border-b border-beige px-5 py-4 sm:px-6">
                <h2 className="text-base font-bold text-espresso">
                  Rincian Transaksi Periode ({report.transactions.length})
                </h2>
              </div>

              {report.transactions.length === 0 ? (
                <div className="p-10 text-center text-sm text-warm-gray-dark">
                  Tidak ada transaksi pada rentang tanggal dan filter yang dipilih.
                </div>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="report-transactions-caption"
                  className="responsive-table-wrapper"
                >
                  <table className="responsive-table w-full border-collapse text-left text-sm">
                    <caption id="report-transactions-caption" className="sr-only">
                      Daftar transaksi penjualan berdasarkan periode laporan
                    </caption>
                    <thead>
                      <tr className="border-b border-beige bg-ivory/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-warm-gray-dark">
                        <th scope="col" className="px-5 py-3">No. Pesanan</th>
                        <th scope="col" className="px-4 py-3">Customer</th>
                        <th scope="col" className="px-4 py-3">Item &amp; Jenis</th>
                        <th scope="col" className="px-4 py-3">Total</th>
                        <th scope="col" className="px-4 py-3">Terbayar</th>
                        <th scope="col" className="px-4 py-3">Sisa</th>
                        <th scope="col" className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-beige/70">
                      {report.transactions.map((t) => {
                        const statusMeta = ORDER_STATUS_META[t.order_status];
                        return (
                          <tr key={t.id} className="hover:bg-ivory/40">
                            <th scope="row" className="px-5 py-4 text-left text-xs">
                              <p className="font-mono font-bold text-espresso">
                                {t.order_number}
                              </p>
                              <p className="mt-0.5 font-normal text-warm-gray-dark">
                                {formatDateTime(t.created_at)}
                              </p>
                            </th>

                            <td data-label="Customer" className="px-4 py-4 text-xs font-semibold text-espresso">
                              {t.customer_name}
                            </td>

                            <td data-label="Item & Jenis" className="max-w-xs px-4 py-4 text-xs">
                              <p className="line-clamp-2 text-espresso">{t.items_summary}</p>
                              <div className="mt-1 flex flex-wrap gap-1">
                                {t.order_types.map((ot) => (
                                  <span
                                    key={ot}
                                    className="rounded bg-ivory px-1.5 py-0.5 text-[10px] font-semibold text-mocha"
                                  >
                                    {ORDER_TYPE_LABEL[ot]}
                                  </span>
                                ))}
                              </div>
                            </td>

                            <td data-label="Total" className="px-4 py-4 text-xs font-bold text-espresso">
                              {formatRupiah(t.total_amount)}
                            </td>

                            <td data-label="Terbayar" className="px-4 py-4 text-xs font-bold text-success">
                              {formatRupiah(t.paid_amount)}
                            </td>

                            <td data-label="Sisa" className="px-4 py-4 text-xs font-semibold text-warm-gray-dark">
                              {formatRupiah(t.remaining_amount)}
                            </td>

                            <td data-label="Status" className="px-4 py-4">
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                              >
                                {statusMeta.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )
      )}
    </section>
  );
}
