// =============================================================
// DASHBOARD OWNER — PRD §4.3 & §10.3
// =============================================================

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toApiError } from "../../api/api-client";
import { getOperationalSummaryApi } from "../../api/staff-api";
import { AlertIcon } from "../../components/Icons";
import { useAuth } from "../../context/AuthContext";
import type { OrderStatus } from "../../types/order";
import type { OperationalSummary } from "../../types/staff";
import { formatTanggal, ORDER_STATUS_META } from "../../utils/order-helpers";

/* ---------- Konstanta tampilan ---------- */

// Ganti jika path halaman Custom Cake di router Anda berbeda
const CUSTOM_CAKES_PATH = "/owner/custom-cakes";

const ICONS = {
  receipt: [
    "M5 21v-16a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v16l-3 -2l-2 2l-2 -2l-2 2l-2 -2l-3 2",
    "M9 7h6",
    "M9 11h6",
  ],
  clock: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M12 7v5l3 3"],
  cash: [
    "M7 9m0 2a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2z",
    "M14 14m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
    "M17 9v-2a2 2 0 0 0 -2 -2h-10a2 2 0 0 0 -2 2v6a2 2 0 0 0 2 2h2",
  ],
  bag: [
    "M6.331 8h11.339a2 2 0 0 1 1.977 2.304l-1.255 8.152a3 3 0 0 1 -2.966 2.544h-6.852a3 3 0 0 1 -2.965 -2.544l-1.255 -8.152a2 2 0 0 1 1.977 -2.304z",
    "M9 11v-5a3 3 0 0 1 6 0v5",
  ],
  cake: ["M4 20h16M5 20v-6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6M12 12V8m0-4v1"],
  box: [
    "M12 3l8 4.5v9l-8 4.5l-8 -4.5v-9l8 -4.5",
    "M12 12l8 -4.5",
    "M12 12v9",
    "M12 12l-8 -4.5",
  ],
  list: ["M9 6h11", "M9 12h11", "M9 18h11", "M5 6v.01", "M5 12v.01", "M5 18v.01"],
  calendar: [
    "M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12z",
    "M16 3v4",
    "M8 3v4",
    "M4 11h16",
  ],
  chevron: ["M9 6l6 6l-6 6"],
  arrowUpRight: ["M17 7l-10 10", "M8 7h9v9"],
} as const;

// Warna segmen mengikuti arti status
const STATUS_COLOR: Record<OrderStatus, string> = {
  pending_payment: "#DCCDB6",
  pending_confirmation: "#C58B3C",
  confirmed: "#527A9B",
  in_progress: "#604632",
  ready_for_pickup: "#B99A70",
  completed: "#387A59",
  cancelled: "#C05252",
};

function Icon({
  paths,
  className = "h-[18px] w-[18px]",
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

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return "Selamat pagi,";
  if (hour < 15) return "Selamat siang,";
  if (hour < 18) return "Selamat sore,";
  return "Selamat malam,";
}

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
      <div role="status" aria-label="Memuat dashboard owner">
        <div className="h-44 animate-pulse rounded-2xl bg-beige/60" />
        <div className="-mt-12 grid gap-3 px-3 sm:grid-cols-2 sm:px-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-32 animate-pulse rounded-2xl border border-beige bg-white" />
          ))}
        </div>
      </div>
    );
  }

  const statusKeys = summary
    ? (Object.keys(summary.counts_by_status) as OrderStatus[])
    : [];
  const statusTotal = summary
    ? statusKeys.reduce((sum, k) => sum + summary.counts_by_status[k], 0)
    : 0;

  const kpis = summary
    ? [
      {
        to: "/owner/orders",
        icon: ICONS.receipt,
        value: summary.total_orders,
        label: "Total pesanan",
        note: "Seluruh riwayat transaksi",
        tone: "text-espresso",
      },
      {
        to: "/owner/orders",
        icon: ICONS.clock,
        value: summary.counts_by_status.pending_confirmation,
        label: "Menunggu konfirmasi",
        note: `${summary.pending_custom_reviews_count} di antaranya Custom Cake`,
        tone: "text-mocha",
      },
      {
        to: "/owner/payments",
        icon: ICONS.cash,
        value: summary.pending_cash_payments_count,
        label: "Tunai perlu verifikasi",
        note: "Antrean konfirmasi kasir",
        tone: "text-warning",
      },
      {
        to: "/owner/orders",
        icon: ICONS.bag,
        value: summary.today_pickup_count,
        label: "Ambil hari ini",
        note: formatTanggal(summary.today_date),
        tone: "text-success",
      },
    ]
    : [];

  const tasks = summary
    ? [
      {
        to: CUSTOM_CAKES_PATH,
        icon: ICONS.cake,
        count: summary.pending_custom_reviews_count,
        title: "Custom Cake menunggu tinjauan",
        desc: "Tetapkan harga atau minta revisi",
      },
      {
        to: "/owner/payments",
        icon: ICONS.cash,
        count: summary.pending_cash_payments_count,
        title: "Pembayaran tunai belum dikonfirmasi",
        desc: "Pastikan uang sudah diterima",
      },
      {
        to: "/owner/orders",
        icon: ICONS.box,
        count: summary.today_pickup_count,
        title: "Pesanan diambil hari ini",
        desc: "Cek pelunasan sebelum selesai",
      },
    ]
    : [];
  const openTasks = tasks.filter((t) => t.count > 0).length;

  const quickLinks = [
    {
      to: "/owner/orders",
      icon: ICONS.list,
      title: "Manajemen pesanan",
      desc: "Konfirmasi dan ubah status",
    },
    {
      to: "/owner/payments",
      icon: ICONS.receipt,
      title: "Verifikasi bayar",
      desc: "Tunai dan koreksi transaksi",
    },
    {
      to: "/owner/products",
      icon: ICONS.cake,
      title: "Produk dan stok",
      desc: "Katalog, varian, harga",
    },
    {
      to: "/owner/capacity",
      icon: ICONS.calendar,
      title: "Kapasitas produksi",
      desc: "Slot Pre-order dan Custom",
    },
  ];

  return (
    <section>
      {/* Pita sapaan */}
      <header className="rounded-2xl bg-mocha px-5 pb-16 pt-5 text-ivory sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs text-beige">{getGreeting()}</p>
            <h1 className="font-serif text-2xl font-medium tracking-tight sm:text-3xl">
              {user?.full_name ?? "Owner"}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {summary && (
              <span className="inline-flex min-h-10 items-center rounded-full border border-ivory/40 px-4 text-xs font-semibold">
                {formatTanggal(summary.today_date)}
              </span>
            )}
            <Link
              to="/owner/orders"
              className="inline-flex min-h-10 items-center rounded-full bg-ivory px-5 text-xs font-semibold text-mocha transition-colors hover:bg-white"
            >
              Kelola pesanan
            </Link>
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

      {summary && (
        <>
          {/* Kartu metrik: menumpang di batas pita */}
          <div className="relative -mt-12 grid gap-3 px-3 sm:grid-cols-2 sm:px-4 lg:grid-cols-4">
            {kpis.map((k) => (
              <Link
                key={k.label}
                to={k.to}
                className="group rounded-2xl border border-beige/70 bg-white p-4 shadow-xs transition-shadow hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-ivory text-mocha">
                    <Icon paths={k.icon} />
                  </span>
                  <span className="grid h-6 w-6 place-items-center rounded-full border border-beige text-warm-gray transition-colors group-hover:border-mocha group-hover:text-mocha">
                    <Icon paths={ICONS.arrowUpRight} className="h-3.5 w-3.5" />
                  </span>
                </div>
                <p className={`mt-3 font-serif text-3xl font-medium leading-none ${k.tone}`}>
                  {k.value}
                </p>
                <p className="mt-1.5 text-xs font-semibold text-espresso">{k.label}</p>
                <p className="mt-0.5 text-[11px] text-warm-gray-dark">{k.note}</p>
              </Link>
            ))}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
            {/* Perlu ditindaklanjuti */}
            <section className="rounded-2xl border border-beige/70 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-espresso">Perlu ditindaklanjuti</h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${openTasks > 0
                      ? "bg-warning/15 text-warning"
                      : "bg-success/15 text-success"
                    }`}
                >
                  {openTasks > 0 ? `${openTasks} antrean` : "Semua beres"}
                </span>
              </div>

              <ul className="mt-2">
                {tasks.map((t) => (
                  <li key={t.title} className="border-t border-beige/60 first:border-t-0">
                    <Link
                      to={t.to}
                      className="group flex items-center gap-3 py-3 transition-colors hover:text-mocha"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ivory text-mocha">
                        <Icon paths={t.icon} />
                      </span>
                      <span
                        className={`w-8 shrink-0 text-center font-serif text-2xl font-medium ${t.count > 0 ? "text-espresso" : "text-warm-gray"
                          }`}
                      >
                        {t.count}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold text-espresso">
                          {t.title}
                        </span>
                        <span className="block text-[11px] text-warm-gray-dark">
                          {t.desc}
                        </span>
                      </span>
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-beige text-warm-gray transition-colors group-hover:border-mocha group-hover:text-mocha">
                        <Icon paths={ICONS.chevron} className="h-3.5 w-3.5" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            {/* Status pesanan */}
            <section className="rounded-2xl border border-beige/70 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-espresso">Status pesanan</h2>
                <span className="text-[11px] text-warm-gray-dark">{statusTotal} total</span>
              </div>

              {statusTotal > 0 ? (
                <div
                  className="mt-3 flex h-2.5 gap-[3px]"
                  role="img"
                  aria-label={statusKeys
                    .map((k) => `${ORDER_STATUS_META[k].label} ${summary.counts_by_status[k]}`)
                    .join(", ")}
                >
                  {statusKeys
                    .filter((k) => summary.counts_by_status[k] > 0)
                    .map((k) => (
                      <div
                        key={k}
                        className="rounded-sm"
                        style={{
                          flexGrow: summary.counts_by_status[k],
                          flexBasis: 0,
                          backgroundColor: STATUS_COLOR[k],
                        }}
                      />
                    ))}
                </div>
              ) : (
                <div className="mt-3 h-2.5 rounded-full bg-ivory" aria-hidden="true" />
              )}

              <ul className="mt-3 grid grid-cols-2 gap-x-5 text-xs">
                {statusKeys.map((k) => (
                  <li
                    key={k}
                    className="flex items-center justify-between gap-2 border-t border-beige/60 py-2"
                  >
                    <span className="flex min-w-0 items-center text-espresso">
                      <span
                        className="mr-2 h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: STATUS_COLOR[k] }}
                      />
                      <span className="truncate">{ORDER_STATUS_META[k].label}</span>
                    </span>
                    <span className="font-semibold text-espresso">
                      {summary.counts_by_status[k]}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}

      {/* Akses cepat */}
      <section className="mt-4 rounded-2xl border border-beige/70 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-semibold text-espresso">Akses cepat</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quickLinks.map((q) => (
            <Link
              key={q.to}
              to={q.to}
              className="rounded-xl border border-beige p-3.5 transition-colors hover:border-gold hover:bg-ivory/40"
            >
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-ivory text-mocha">
                <Icon paths={q.icon} />
              </span>
              <p className="mt-2.5 text-xs font-semibold text-espresso">{q.title}</p>
              <p className="mt-0.5 text-[11px] text-warm-gray-dark">{q.desc}</p>
            </Link>
          ))}
        </div>
      </section>
    </section>
  );
}