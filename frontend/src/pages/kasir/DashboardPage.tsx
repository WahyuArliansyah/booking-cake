// =============================================================
// DASHBOARD KASIR
// =============================================================

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toApiError } from "../../api/api-client";
import {
  getOperationalSummaryApi,
  listManageOrdersApi,
  listManagePaymentsApi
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


/* ---------- Konstanta tampilan ---------- */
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
  check: ["M5 12l5 5l10 -10"],
} as const;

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
      <div role="status" aria-label="Memuat dashboard kasir">
        <div className="h-44 animate-pulse rounded-2xl bg-beige/60" />
        <div className="-mt-12 grid gap-3 px-3 sm:grid-cols-2 sm:px-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-32 animate-pulse rounded-2xl border border-beige bg-white" />
          ))}
        </div>
      </div>
    );
  }

  const kpis = summary
    ? [
      {
        to: "/cashier/orders",
        icon: ICONS.clock,
        value: summary.counts_by_status.pending_confirmation,
        label: "Menunggu konfirmasi",
        note: "Pesanan siap ditinjau toko",
        tone: "text-mocha",
      },
      {
        to: "/cashier/payments",
        icon: ICONS.cash,
        value: summary.pending_cash_payments_count,
        label: "Tunai perlu verifikasi",
        note: "Menunggu konfirmasi kasir",
        tone: "text-warning",
      },
      {
        to: "/cashier/orders",
        icon: ICONS.bag,
        value: summary.today_pickup_count,
        label: "Ambil hari ini",
        note: formatTanggal(summary.today_date),
        tone: "text-espresso",
      },
      {
        to: "/cashier/orders",
        icon: ICONS.box,
        value: summary.counts_by_status.ready_for_pickup,
        label: "Siap diambil",
        note: "Menunggu pengambilan dan pelunasan",
        tone: "text-success",
      },
    ]
    : [];

  // const quickLinks = [
  //   { to: "/cashier/orders", icon: ICONS.list, title: "Manajemen pesanan", desc: "Konfirmasi dan ubah status" },
  //   { to: "/cashier/payments", icon: ICONS.receipt, title: "Verifikasi bayar", desc: "Konfirmasi tunai dan pelunasan" },
  // ];

  return (
    <section>
      {/* Pita sapaan */}
      <header className="rounded-2xl bg-mocha px-5 pb-18 pt-5 text-ivory sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs text-beige">{getGreeting()}</p>
            <h1 className="font-serif text-2xl font-medium tracking-tight sm:text-3xl">
              {user?.full_name ?? "Kasir"}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {summary && (
              <span className="inline-flex min-h-10 items-center border-b border-ivory/40 px-1 text-xs font-semibold">
                {formatTanggal(summary.today_date)}
              </span>
            )}
            <Link
              to="/cashier/orders"
              className="inline-flex min-h-10 items-center rounded-full bg-mocha px-5 text-xs font-semibold text-white transition-colors border border-ivory/40  hover:bg-white hover:text-mocha"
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

          <section className="mt-4 w-full rounded-2xl border border-beige/70 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-espresso">Antrean kasir</h2>
              <span
                className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${pendingCash.length + pendingOrders.length > 0
                  ? "bg-warning/15 text-warning"
                  : "bg-success/15 text-success"
                  }`}
              >
                {pendingCash.length + pendingOrders.length > 0
                  ? `${pendingCash.length + pendingOrders.length} perlu diproses`
                  : "Semua beres"}
              </span>
            </div>

            <div className="mt-3 grid md:grid-cols-2">
              {/* Kolom: tunai menunggu konfirmasi */}
              <div className="min-w-0 md:pr-5">
                <div className="flex items-center justify-between gap-2 py-1">
                  <div className="py-1">
                    <h3 className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.06em] text-warm-gray-dark">
                      Tunai menunggu ({pendingCash.length})
                    </h3>
                  </div>
                  <Link
                    to="/cashier/payments"
                    className="whitespace-nowrap text-[11px] font-semibold text-mocha hover:underline"
                  >
                    Lihat semua
                  </Link>
                </div>

                {pendingCash.length === 0 ? (
                  <div className="flex min-h-36 flex-col items-center justify-center gap-1.5 text-center">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-success/15 text-success">
                      <Icon paths={ICONS.check} />
                    </span>
                    <p className="text-xs font-semibold text-espresso">Tidak ada tunai menunggu</p>
                    <p className="text-[11px] text-warm-gray-dark">Semua uang tunai sudah diverifikasi</p>
                  </div>
                ) : (
                  <ul className="text-xs">
                    {pendingCash.map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between gap-3 border-t border-beige/60 py-3 first:border-t-0"
                      >
                        <div className="min-w-0">
                          <p className="font-mono font-bold text-espresso">
                            {p.order?.order_number ?? p.reference_number}
                          </p>
                          <p className="truncate text-warm-gray-dark">
                            {p.order?.customer?.full_name ?? "Customer"} ·{" "}
                            {p.payment_type === "dp" ? "DP 50%" : "Pelunasan"}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-semibold text-mocha">{formatRupiah(Number(p.amount))}</p>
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
              </div>

              {/* Kolom: pesanan menunggu konfirmasi */}
              <div className="mt-4 min-w-0 border-t border-beige/60 pt-4 md:mt-0 md:border-l md:border-t-0 md:pl-5 md:pt-0">
                <div className="flex items-center justify-between gap-2 py-1">
                  <div className="py-1">
                    <h3 className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.06em] text-warm-gray-dark">
                      Pesanan menunggu ({pendingOrders.length})
                    </h3>
                  </div>
                  <Link
                    to="/cashier/orders"
                    className="whitespace-nowrap text-[11px] font-semibold text-mocha hover:underline"
                  >
                    Kelola pesanan
                  </Link>
                </div>

                {pendingOrders.length === 0 ? (
                  <div className="flex min-h-36 flex-col items-center justify-center gap-1.5 text-center">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-success/15 text-success">
                      <Icon paths={ICONS.check} />
                    </span>
                    <p className="text-xs font-semibold text-espresso">Semua sudah ditindaklanjuti</p>
                    <p className="text-[11px] text-warm-gray-dark">Pesanan baru akan muncul di sini</p>
                  </div>
                ) : (
                  <ul className="text-xs">
                    {pendingOrders.map((o) => (
                      <li
                        key={o.id}
                        className="flex items-center justify-between gap-3 border-t border-beige/60 py-3 first:border-t-0"
                      >
                        <div className="min-w-0">
                          <p className="font-mono font-bold text-espresso">{o.order_number}</p>
                          <p className="truncate text-warm-gray-dark">
                            {o.customer?.full_name ?? "Customer"} · Ambil {formatTanggal(o.pickup_date)} (
                            {formatJam(o.pickup_time)})
                          </p>
                        </div>
                        <span className="shrink-0 font-semibold text-mocha">
                          {Number(o.total_amount) > 0
                            ? formatRupiah(Number(o.total_amount))
                            : "Custom Cake"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        </>
      )}

      {/* Akses cepat */}
      <div className="mt-4 grid gap-3 border-t border-beige/60 pt-4 sm:grid-cols-2">
        <Link
          to="/cashier/payments"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-black px-6 py-2 text-xs font-semibold text-ivory transition-colors hover:bg-white hover:text-mocha hover:border-mocha  bg-mocha"
        >
          <Icon paths={ICONS.receipt} className="h-4 w-4" />
          Verifikasi bayar
        </Link>
        <Link
          to="/cashier/orders"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-6 py-2 text-xs font-semibold transition-colors border border-black text-ivory hover:bg-white hover:text-mocha hover:border-mocha bg-mocha"
        >
          <Icon paths={ICONS.list} className="h-4 w-4" />
          Kelola pesanan
        </Link>
      </div>
    </section>
  );
}