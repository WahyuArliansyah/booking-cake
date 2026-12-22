// =============================================================
// LAPORAN PENJUALAN & TRANSAKSI (KHUSUS OWNER)
// Sesuai PRD §4.3, §10.3, §11 FR-15, & §12.3
// =============================================================

import { useEffect, useMemo, useState } from "react";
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

type Preset = "7d" | "30d" | "month" | "all";

const PRESETS: Array<{ id: Preset; label: string }> = [
  { id: "7d", label: "7 hari" },
  { id: "30d", label: "30 hari" },
  { id: "month", label: "Bulan ini" },
  { id: "all", label: "Semua waktu" },
];

const TX_PREVIEW_COUNT = 10;

const KPI_ICONS = {
  wallet: [
    "M17 8v-3a1 1 0 0 0 -1 -1h-10a2 2 0 0 0 0 4h12a1 1 0 0 1 1 1v3m0 4v3a1 1 0 0 1 -1 1h-12a2 2 0 0 1 -2 -2v-12",
    "M20 12v4h-4a2 2 0 0 1 0 -4h4",
  ],
  bag: [
    "M6.331 8h11.339a2 2 0 0 1 1.977 2.304l-1.255 8.152a3 3 0 0 1 -2.966 2.544h-6.852a3 3 0 0 1 -2.965 -2.544l-1.255 -8.152a2 2 0 0 1 1.977 -2.304z",
    "M9 11v-5a3 3 0 0 1 6 0v5",
  ],
  hourglass: [
    "M6.5 7h11",
    "M6.5 17h11",
    "M6 20v-2a6 6 0 1 1 12 0v2a1 1 0 0 1 -1 1h-10a1 1 0 0 1 -1 -1z",
    "M6 4v2a6 6 0 1 0 12 0v-2a1 1 0 0 0 -1 -1h-10a1 1 0 0 0 -1 1z",
  ],
  check: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M9 12l2 2l4 -4"],
  cake: ["M4 20h16M5 20v-6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6M12 12V8m0-4v1"],
} as const;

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

/** Rp 18,4 jt / Rp 1,2 M untuk angka besar di kartu metrik. */
function formatRupiahShort(value: number): string {
  const n = Number(value) || 0;
  const fmt = (x: number) => x.toFixed(1).replace(".", ",").replace(/,0$/, "");
  if (Math.abs(n) >= 1_000_000_000) return `Rp ${fmt(n / 1_000_000_000)} M`;
  if (Math.abs(n) >= 1_000_000) return `Rp ${fmt(n / 1_000_000)} jt`;
  return formatRupiah(n);
}

function Icon({
  paths,
  className = "h-4 w-4",
}: {
  paths: readonly string[];
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** Bar bersegmen: lebar tiap bagian mengikuti nilainya. */
function SegmentBar({
  parts,
}: {
  parts: Array<{ value: number; className: string }>;
}) {
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  if (total <= 0) {
    return <div className="h-2.5 rounded-full bg-ivory" aria-hidden="true" />;
  }
  return (
    <div className="flex h-2.5 gap-[3px]" aria-hidden="true">
      {parts
        .filter((p) => p.value > 0)
        .map((p, i) => (
          <div
            key={i}
            className={`rounded-sm ${p.className}`}
            style={{ flexGrow: p.value, flexBasis: 0 }}
          />
        ))}
    </div>
  );
}

export default function ReportsPage() {
  const defaultRange = getDefaultMonthRange();

  const [fromDate, setFromDate] = useState(defaultRange.from);
  const [toDate, setToDate] = useState(defaultRange.to);
  const [orderType, setOrderType] = useState<"" | OrderType>("");
  const [activePreset, setActivePreset] = useState<Preset | null>("month");
  const [showAllTx, setShowAllTx] = useState(false);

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

  const applyPreset = (preset: Preset) => {
    setIsLoading(true);
    setActivePreset(preset);
    setShowAllTx(false);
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

  // Data diagram batang: maksimal 14 hari terakhir, urut dari lama ke baru
  const dailyChart = useMemo(() => {
    const days = [...(report?.daily_breakdown ?? [])]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14);
    const max = Math.max(1, ...days.map((d) => Number(d.gross_amount)));
    const total = days.reduce((sum, d) => sum + Number(d.gross_amount), 0);
    const peak = days.reduce<(typeof days)[number] | null>(
      (best, d) => (!best || d.gross_amount > best.gross_amount ? d : best),
      null
    );
    return {
      days,
      max,
      average: days.length > 0 ? total / days.length : 0,
      peak,
    };
  }, [report?.daily_breakdown]);

  const methodRows = report
    ? [
      {
        key: "cash",
        label: "Tunai di toko",
        data: report.by_payment_method.cash,
        dot: "bg-mocha",
      },
      {
        key: "va",
        label: "Virtual Account",
        data: report.by_payment_method.va,
        dot: "bg-gold",
      },
      {
        key: "bank",
        label: "Transfer BCA",
        data: report.by_payment_method.bank,
        dot: "bg-beige",
      },
    ]
    : [];

  const typeRows = report
    ? [
      {
        key: "ready_stock",
        label: "Ready stock",
        data: report.by_order_type.ready_stock,
        dot: "bg-mocha",
      },
      {
        key: "preorder",
        label: "Pre-order",
        data: report.by_order_type.preorder,
        dot: "bg-gold",
      },
      {
        key: "custom",
        label: "Custom cake",
        data: report.by_order_type.custom,
        dot: "bg-beige",
      },
    ]
    : [];

  const visibleTransactions = report
    ? showAllTx
      ? report.transactions
      : report.transactions.slice(0, TX_PREVIEW_COUNT)
    : [];

  return (
    <section>
      {/* Pita judul + filter */}
      <header className="rounded-2xl bg-mocha px-5 pb-16 pt-5 text-ivory sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif text-2xl font-medium tracking-tight sm:text-3xl">
            Laporan Penjualan
          </h1>
          <button
            type="button"
            disabled={!report || report.transactions.length === 0}
            onClick={handleExportCsv}
            className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-full bg-ivory px-5 py-2 text-xs font-semibold text-mocha transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Ekspor CSV
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Periode cepat">
          {PRESETS.map((p) => {
            const selected = activePreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={selected}
                onClick={() => applyPreset(p.id)}
                className={`min-h-9 cursor-pointer rounded-full border px-4 py-1 text-xs font-semibold transition-colors ${selected
                    ? "border-ivory bg-ivory text-mocha"
                    : "border-ivory/35 text-ivory hover:bg-white/10"
                  }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="report-from" className="mb-1 block text-xs font-semibold text-beige">
              Dari tanggal
            </label>
            <input
              id="report-from"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setIsLoading(true);
                setActivePreset(null);
                setShowAllTx(false);
                setFromDate(e.target.value);
              }}
              className="min-h-10 w-full rounded-xl border border-ivory/30 bg-white/10 px-3 text-sm text-ivory [color-scheme:dark]"
            />
          </div>

          <div>
            <label htmlFor="report-to" className="mb-1 block text-xs font-semibold text-beige">
              Sampai tanggal
            </label>
            <input
              id="report-to"
              type="date"
              value={toDate}
              onChange={(e) => {
                setIsLoading(true);
                setActivePreset(null);
                setShowAllTx(false);
                setToDate(e.target.value);
              }}
              className="min-h-10 w-full rounded-xl border border-ivory/30 bg-white/10 px-3 text-sm text-ivory [color-scheme:dark]"
            />
          </div>

          <div>
            <label htmlFor="report-order-type" className="mb-1 block text-xs font-semibold text-beige">
              Jenis pesanan
            </label>
            <div className="relative">
              <select
                id="report-order-type"
                value={orderType}
                onChange={(e) => {
                  setIsLoading(true);
                  setShowAllTx(false);
                  setOrderType(e.target.value as "" | OrderType);
                }}
                className="min-h-10 w-full cursor-pointer appearance-none rounded-xl border border-ivory/30 bg-white/10 py-2 pl-3 pr-9 text-sm text-ivory [color-scheme:dark]"
              >
                <option value="">Semua jenis</option>
                <option value="ready_stock">Ready Stock</option>
                <option value="preorder">Pre-order</option>
                <option value="custom">Custom Cake</option>
              </select>
              <svg
                viewBox="0 0 20 20"
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-beige"
              >
                <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>
        </div>
      </header>

      {loadError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-2xl border border-error/40 bg-error/[0.08] px-4 py-3 text-sm text-espresso"
        >
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-error" />
          <span>{loadError}</span>
        </div>
      )}

      {isLoading ? (
        <div className="-mt-12 space-y-4 px-3 sm:px-4" role="status" aria-label="Memuat laporan penjualan">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-28 animate-pulse rounded-2xl border border-beige bg-white" />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-2xl border border-beige bg-white" />
        </div>
      ) : (
        report &&
        summary && (
          <>
            {/* Kartu metrik: menumpang di batas pita */}
            <div className="relative -mt-12 grid gap-3 px-3 sm:grid-cols-2 sm:px-4 lg:grid-cols-4">
              {[
                {
                  icon: KPI_ICONS.wallet,
                  value: formatRupiahShort(summary.total_cash_received),
                  label: "Pemasukan diterima",
                  note: `DP ${formatRupiahShort(summary.dp_received)} · Lunas ${formatRupiahShort(summary.final_received)}`,
                  tone: "text-espresso",
                },
                {
                  icon: KPI_ICONS.bag,
                  value: formatRupiahShort(summary.gross_order_value),
                  label: "Nilai pesanan aktif",
                  note: `${summary.active_orders} pesanan · rata-rata ${formatRupiahShort(summary.average_order_value)}`,
                  tone: "text-espresso",
                },
                {
                  icon: KPI_ICONS.hourglass,
                  value: formatRupiahShort(summary.outstanding_receivable),
                  label: "Sisa tagihan",
                  note: "Menunggu DP atau pelunasan",
                  tone: "text-warning",
                },
                {
                  icon: KPI_ICONS.check,
                  value: `${summary.completed_orders}`,
                  suffix: `/ ${summary.total_orders}`,
                  label: "Pesanan selesai",
                  note: `Dibatalkan: ${summary.cancelled_orders}`,
                  tone: "text-espresso",
                },
              ].map((k) => (
                <div
                  key={k.label}
                  className="rounded-2xl border border-beige/70 bg-white p-4 shadow-xs"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-ivory text-mocha">
                    <Icon paths={k.icon} className="h-[18px] w-[18px]" />
                  </span>
                  <p className={`mt-3 font-serif text-2xl font-medium ${k.tone}`}>
                    {k.value}
                    {"suffix" in k && (
                      <span className="ml-1.5 font-sans text-xs font-normal text-warm-gray-dark">
                        {k.suffix}
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-espresso">{k.label}</p>
                  <p className="mt-0.5 text-[11px] text-warm-gray-dark">{k.note}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 grid gap-4 px-0 sm:px-1 lg:grid-cols-2">
              {/* Pemasukan per metode */}
              <div className="rounded-2xl border border-beige/70 bg-white p-5 shadow-xs">
                <h2 className="text-sm font-semibold text-espresso">Pemasukan per metode</h2>
                <p className="mb-3 mt-1 font-serif text-2xl font-medium text-espresso">
                  {formatRupiah(summary.total_cash_received)}
                </p>
                <SegmentBar
                  parts={methodRows.map((r) => ({
                    value: Number(r.data.amount),
                    className: r.dot,
                  }))}
                />
                <ul className="mt-3 text-xs">
                  {methodRows.map((r) => (
                    <li
                      key={r.key}
                      className="flex items-center justify-between gap-3 border-t border-beige/60 py-2 first:border-t-0"
                    >
                      <span className="flex items-center text-espresso">
                        <span className={`mr-2 h-2 w-2 rounded-full ${r.dot}`} />
                        {r.label}{" "}
                        <span className="ml-1 text-warm-gray-dark">({r.data.count}×)</span>
                      </span>
                      <span className="font-semibold text-espresso">
                        {formatRupiah(r.data.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Penjualan per jenis */}
              <div className="rounded-2xl border border-beige/70 bg-white p-5 shadow-xs">
                <h2 className="text-sm font-semibold text-espresso">Penjualan per jenis</h2>
                <p className="mb-3 mt-1 font-serif text-2xl font-medium text-espresso">
                  {summary.total_orders}{" "}
                  <span className="font-sans text-xs font-normal text-warm-gray-dark">pesanan</span>
                </p>
                <SegmentBar
                  parts={typeRows.map((r) => ({
                    value: Number(r.data.revenue),
                    className: r.dot,
                  }))}
                />
                <ul className="mt-3 text-xs">
                  {typeRows.map((r) => (
                    <li
                      key={r.key}
                      className="flex items-center justify-between gap-3 border-t border-beige/60 py-2 first:border-t-0"
                    >
                      <span className="flex items-center text-espresso">
                        <span className={`mr-2 h-2 w-2 rounded-full ${r.dot}`} />
                        {r.label}{" "}
                        <span className="ml-1 text-warm-gray-dark">
                          · {r.data.quantity} pcs ({r.data.orders_count} order)
                        </span>
                      </span>
                      <span className="font-semibold text-espresso">
                        {formatRupiah(r.data.revenue)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Produk terlaris */}
              <div className="rounded-2xl border border-beige/70 bg-white p-5 shadow-xs">
                <h2 className="text-sm font-semibold text-espresso">Produk terlaris</h2>
                {report.top_products.length === 0 ? (
                  <p className="mt-3 text-sm text-warm-gray-dark">
                    Belum ada data produk terjual pada periode ini.
                  </p>
                ) : (
                  <ul className="mt-2 text-xs">
                    {report.top_products.map((prod) => (
                      <li
                        key={prod.product_name}
                        className="flex items-center gap-3 border-t border-beige/60 py-2.5 first:border-t-0"
                      >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-ivory text-mocha">
                          <Icon paths={KPI_ICONS.cake} className="h-[18px] w-[18px]" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-espresso">{prod.product_name}</p>
                          <p className="text-[11px] text-warm-gray-dark">
                            {prod.quantity} terjual · {prod.orders_count} pesanan
                          </p>
                        </div>
                        <span className="shrink-0 font-semibold text-mocha">
                          {formatRupiahShort(prod.revenue)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Rekap harian */}
              <div className="rounded-2xl border border-beige/70 bg-white p-5 shadow-xs">
                <h2 className="text-sm font-semibold text-espresso">Rekap harian</h2>
                {dailyChart.days.length === 0 ? (
                  <p className="mt-3 text-sm text-warm-gray-dark">
                    Belum ada penjualan harian tercatat pada periode ini.
                  </p>
                ) : (
                  <>
                    <p className="mt-1 font-serif text-2xl font-medium text-espresso">
                      {formatRupiahShort(dailyChart.average)}{" "}
                      <span className="font-sans text-xs font-normal text-warm-gray-dark">
                        rata-rata per hari
                      </span>
                    </p>
                    <div
                      className="mt-4 flex h-24 items-end gap-1.5"
                      role="img"
                      aria-label={`Diagram penjualan ${dailyChart.days.length} hari terakhir`}
                    >
                      {dailyChart.days.map((d) => {
                        const isPeak = dailyChart.peak?.date === d.date;
                        const pct = Math.max(
                          4,
                          Math.round((Number(d.gross_amount) / dailyChart.max) * 100)
                        );
                        return (
                          <div
                            key={d.date}
                            title={`${formatTanggal(d.date)}: ${formatRupiah(d.gross_amount)} · ${d.orders_count} pesanan`}
                            className={`flex-1 rounded-t-md ${isPeak ? "bg-mocha" : "bg-beige"}`}
                            style={{ height: `${pct}%` }}
                          />
                        );
                      })}
                    </div>
                    <div className="mt-2 flex justify-between gap-2 text-[11px] text-warm-gray-dark">
                      <span>{formatTanggal(dailyChart.days[0].date)}</span>
                      {dailyChart.peak && (
                        <span className="text-center">
                          Puncak: {formatTanggal(dailyChart.peak.date)} ·{" "}
                          {formatRupiahShort(dailyChart.peak.gross_amount)}
                        </span>
                      )}
                      <span>{formatTanggal(dailyChart.days[dailyChart.days.length - 1].date)}</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Rincian transaksi */}
            <div className="mt-4 overflow-hidden rounded-2xl border border-beige/70 bg-white shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
                <h2 className="text-sm font-semibold text-espresso">
                  Rincian transaksi{" "}
                  <span className="font-normal text-warm-gray-dark">
                    ({report.transactions.length})
                  </span>
                </h2>
              </div>

              {report.transactions.length === 0 ? (
                <div className="border-t border-beige/60 p-10 text-center text-sm text-warm-gray-dark">
                  Tidak ada transaksi pada rentang tanggal dan filter yang dipilih.
                </div>
              ) : (
                <>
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
                        <tr className="border-y border-beige/60 text-[11px] font-semibold uppercase tracking-[0.06em] text-warm-gray-dark">
                          <th scope="col" className="px-5 py-3">No. Pesanan</th>
                          <th scope="col" className="px-4 py-3">Customer</th>
                          <th scope="col" className="px-4 py-3">Item &amp; Jenis</th>
                          <th scope="col" className="px-4 py-3">Total</th>
                          <th scope="col" className="px-4 py-3">Terbayar</th>
                          <th scope="col" className="px-4 py-3">Sisa</th>
                          <th scope="col" className="px-4 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-beige/60">
                        {visibleTransactions.map((t) => {
                          const statusMeta = ORDER_STATUS_META[t.order_status];
                          return (
                            <tr key={t.id} className="hover:bg-ivory/40">
                              <th scope="row" className="px-5 py-3.5 text-left text-xs">
                                <p className="font-mono font-bold text-espresso">{t.order_number}</p>
                                <p className="mt-0.5 font-normal text-warm-gray-dark">
                                  {formatDateTime(t.created_at)}
                                </p>
                              </th>

                              <td data-label="Customer" className="px-4 py-3.5 text-xs font-semibold text-espresso">
                                {t.customer_name}
                              </td>

                              <td data-label="Item & Jenis" className="max-w-xs px-4 py-3.5 text-xs">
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

                              <td data-label="Total" className="px-4 py-3.5 text-xs font-bold text-espresso">
                                {formatRupiah(t.total_amount)}
                              </td>

                              <td data-label="Terbayar" className="px-4 py-3.5 text-xs font-bold text-success">
                                {formatRupiah(t.paid_amount)}
                              </td>

                              <td data-label="Sisa" className="px-4 py-3.5 text-xs font-semibold text-warm-gray-dark">
                                {formatRupiah(t.remaining_amount)}
                              </td>

                              <td data-label="Status" className="px-4 py-3.5">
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

                  {report.transactions.length > TX_PREVIEW_COUNT && (
                    <div className="border-t border-beige/60 px-5 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => setShowAllTx((v) => !v)}
                        className="min-h-10 cursor-pointer rounded-xl border border-beige px-4 py-1.5 text-xs font-semibold text-espresso hover:bg-ivory"
                      >
                        {showAllTx
                          ? "Tampilkan lebih sedikit"
                          : `Tampilkan semua (${report.transactions.length})`}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )
      )}
    </section>
  );
}