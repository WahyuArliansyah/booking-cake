// =============================================================
// HALAMAN PENINJAUAN CUSTOM CAKE (KHUSUS OWNER)
// Sesuai PRD §4.3, §6.3, & §10.3
// =============================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toApiError } from "../../api/api-client";
import { listManageCustomCakesApi } from "../../api/staff-api";
import { AlertIcon, CheckCircleIcon } from "../../components/Icons";
import CustomCakeReviewDialog from "../../components/owner/CustomCakeReviewDialog";
import type { CustomApprovalStatus } from "../../types/order";
import type {
  CustomCountsByStatus,
  ManagedCustomRequest,
} from "../../types/staff";
import {
  CUSTOM_APPROVAL_META,
  formatJam,
  formatTanggal,
} from "../../utils/order-helpers";
import { formatRupiah } from "../../utils/product-helpers";

const PAGE_SIZE = 10;

const STATUS_TABS: Array<{ id: "" | CustomApprovalStatus; label: string }> = [
  { id: "", label: "Semua Pengajuan" },
  { id: "pending", label: "Menunggu Tinjauan" },
  { id: "approved", label: "Disetujui / Penawaran" },
  { id: "revision", label: "Perlu Revisi" },
  { id: "rejected", label: "Ditolak" },
];

const STAT_CARDS: Array<{
  id: CustomApprovalStatus;
  label: string;
  dot: string;
  ring: string;
}> = [
    { id: "pending", label: "Menunggu", dot: "bg-warning", ring: "ring-warning/50" },
    { id: "approved", label: "Penawaran", dot: "bg-success", ring: "ring-success/50" },
    { id: "revision", label: "Revisi", dot: "bg-gold", ring: "ring-gold/60" },
    { id: "rejected", label: "Ditolak", dot: "bg-error", ring: "ring-error/50" },
  ];

const BAR_COLOR: Record<CustomApprovalStatus, string> = {
  pending: "bg-warning",
  approved: "bg-success",
  revision: "bg-gold",
  rejected: "bg-error",
};

export default function CustomCakesPage() {
  const [requests, setRequests] = useState<ManagedCustomRequest[]>([]);
  const [counts, setCounts] = useState<CustomCountsByStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<"" | CustomApprovalStatus>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);

  // Pratinjau gambar (klik)
  const previewDialogRef = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<{ url: string; title: string } | null>(null);
  const [isZoomed, setIsZoomed] = useState(false);

  const fetchRequests = useCallback(async () => {
    try {
      const { data } = await listManageCustomCakesApi({
        approval_status: statusFilter || undefined,
        search: searchQuery.trim() || undefined,
      });
      setRequests(data.data?.requests ?? []);
      setCounts(data.data?.counts_by_status ?? null);
      setLoadError(null);
    } catch (err) {
      setLoadError(toApiError(err).message);
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    let cancelled = false;
    const loadInitial = async () => {
      try {
        const { data } = await listManageCustomCakesApi({
          approval_status: statusFilter || undefined,
          search: searchQuery.trim() || undefined,
        });
        if (cancelled) return;
        setRequests(data.data?.requests ?? []);
        setCounts(data.data?.counts_by_status ?? null);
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
  }, [statusFilter, searchQuery]);

  // Setiap filter/pencarian berubah, kembali ke halaman 1
  const changeStatus = (value: "" | CustomApprovalStatus) => {
    setStatusFilter(value);
    setPage(1);
  };
  const changeSearch = (value: string) => {
    setSearchQuery(value);
    setPage(1);
  };

  // "Menunggu Tinjauan" selalu di paling atas, sisanya terbaru dulu
  const sortedRequests = useMemo(() => {
    const rank = (r: ManagedCustomRequest) => (r.approval_status === "pending" ? 0 : 1);
    return [...requests].sort(
      (a, b) =>
        rank(a) - rank(b) || Date.parse(b.created_at) - Date.parse(a.created_at)
    );
  }, [requests]);

  const totalPages = Math.max(1, Math.ceil(sortedRequests.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const pageItems = sortedRequests.slice(startIndex, startIndex + PAGE_SIZE);

  const selectedRequest =
    requests.find((r) => r.id === selectedRequestId) ?? null;

  const openPreview = (url: string, title: string) => {
    setPreview({ url, title });
    setIsZoomed(false);
    const dialog = previewDialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  };

  return (
    <section className="space-y-5">
      <header className="rounded-2xl border border-beige bg-white p-6 shadow-xs">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-mocha">
          Panel Owner
        </p>
        <h1 className="mt-1.5 font-serif text-2xl font-medium tracking-tight text-espresso sm:text-3xl">
          Peninjauan Custom Cake
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-warm-gray-dark">
          Tinjau desain customer, tetapkan harga penawaran dan estimasi
          pengerjaan, atau minta revisi/tolak dengan alasan yang jelas.
        </p>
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

      {/* Filter & Pencarian */}
      <div className="grid gap-3 rounded-2xl border border-beige bg-white p-4 shadow-xs sm:grid-cols-2">
        <div>
          <label
            htmlFor="custom-status-filter"
            className="mb-1 block text-xs font-semibold text-espresso"
          >
            Status Pengajuan
          </label>
          <div className="relative">
            <select
              id="custom-status-filter"
              value={statusFilter}
              onChange={(e) => changeStatus(e.target.value as "" | CustomApprovalStatus)}
              className="min-h-11 w-full cursor-pointer appearance-none rounded-xl border border-beige bg-ivory/40 py-2 pl-3.5 pr-10 text-sm text-espresso focus:border-mocha focus:outline-none"
            >
              {STATUS_TABS.map((tab) => {
                const badgeCount =
                  tab.id === ""
                    ? counts
                      ? Object.values(counts).reduce((a, b) => a + b, 0)
                      : null
                    : counts?.[tab.id] ?? null;

                return (
                  <option key={tab.id || "all"} value={tab.id}>
                    {tab.label}
                    {badgeCount !== null ? ` (${badgeCount})` : ""}
                  </option>
                );
              })}
            </select>
            <svg
              viewBox="0 0 20 20"
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-warm-gray-dark"
            >
              <path
                d="M5 7.5l5 5 5-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        <search>
          <label
            htmlFor="custom-cake-search"
            className="mb-1 block text-xs font-semibold text-espresso"
          >
            Cari Pengajuan Custom Cake
          </label>
          <input
            id="custom-cake-search"
            type="search"
            value={searchQuery}
            onChange={(e) => changeSearch(e.target.value)}
            placeholder="No. order, customer, rasa, ukuran, desain..."
            className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3.5 text-sm text-espresso placeholder:text-warm-gray"
          />
        </search>
      </div>

      {/* Daftar ringkas */}
      {isLoading ? (
        <div className="space-y-2" role="status" aria-label="Memuat pengajuan Custom Cake">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-20 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      ) : sortedRequests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gold/60 bg-white p-10 text-center">
          <h2 className="font-serif text-xl font-semibold text-espresso">
            Belum ada pengajuan Custom Cake
          </h2>
          <p className="mt-1.5 text-sm text-warm-gray-dark">
            Pengajuan dari customer akan muncul di sini untuk ditinjau.
          </p>
        </div>
      ) : (
        <>
          <ul className="space-y-2">
            {pageItems.map((req) => {
              const approvalMeta = CUSTOM_APPROVAL_META[req.approval_status];
              const qty = req.order_item?.quantity ?? 1;
              const canAction =
                req.order?.order_status === "pending_confirmation" &&
                req.approval_status !== "rejected";
              const title = `${req.order?.order_number ?? "Custom Cake"} · ${req.flavor_request}`;

              return (
                <li
                  key={req.id}
                  className="relative flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-beige bg-white py-2.5 pl-4 pr-3 shadow-xs transition hover:shadow-md sm:flex-nowrap"
                >
                  {/* Garis warna status */}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-0 left-0 w-1 rounded-l-xl ${BAR_COLOR[req.approval_status]}`}
                  />

                  {/* Foto 64px: hover = pratinjau melayang, klik = jendela besar */}
                  <div className="group relative shrink-0">
                    {req.reference_image_url ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openPreview(req.reference_image_url!, title)}
                          aria-label={`Perbesar gambar referensi ${title}`}
                          className="relative block h-16 w-16 cursor-zoom-in overflow-hidden rounded-lg border border-beige"
                        >
                          <img
                            src={req.reference_image_url}
                            alt=""
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                          <span
                            aria-hidden="true"
                            className="absolute inset-0 grid place-items-center bg-espresso/0 text-ivory opacity-0 transition group-hover:bg-espresso/40 group-hover:opacity-100"
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5">
                              <circle cx="11" cy="11" r="6" />
                              <path d="M20 20l-4-4M11 8v6M8 11h6" />
                            </svg>
                          </span>
                        </button>

                        {/* Pratinjau melayang, hanya di layar lebar */}
                        {/* Pratinjau melayang, hanya di layar lebar */}
                        <div className="pointer-events-none absolute left-full top-0 z-30 ml-3 hidden w-[15.5rem]">
                          <img
                            src={req.reference_image_url}
                            alt=""
                            className="h-60 w-60 max-w-none rounded-lg object-cover"
                          />
                        </div>
                      </>
                    ) : (
                      <div className="grid h-16 w-16 place-items-center rounded-lg border border-dashed border-beige bg-ivory text-[10px] text-warm-gray">
                        Tanpa foto
                      </div>
                    )}
                  </div>

                  {/* Info utama */}
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate text-sm font-semibold text-espresso">
                      <span className="font-mono text-xs font-bold">
                        {req.order?.order_number ?? "-"}
                      </span>{" "}
                      · {req.flavor_request} · {req.size_request}{" "}
                      <span className="font-normal text-warm-gray-dark">({qty} kue)</span>
                    </p>
                    <p className="truncate text-xs text-warm-gray-dark">
                      {req.order?.customer?.full_name ?? "Customer"} ·{" "}
                      {formatTanggal(req.order?.pickup_date)} ·{" "}
                      {formatJam(req.order?.pickup_time)} WIB
                    </p>
                  </div>

                  {/* Status, harga, aksi */}
                  <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end">
                    <span
                      className={`inline-flex shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${approvalMeta.badgeClass}`}
                    >
                      {approvalMeta.label}
                    </span>

                    <p className="min-w-24 text-right text-sm font-semibold text-mocha">
                      {req.proposed_price !== null ? (
                        formatRupiah(Number(req.proposed_price) * qty)
                      ) : (
                        <span className="font-normal text-warm-gray">Belum ada harga</span>
                      )}
                    </p>

                    <button
                      type="button"
                      onClick={() => setSelectedRequestId(req.id)}
                      className={`min-h-10 shrink-0 cursor-pointer rounded-xl px-4 py-1.5 text-xs font-semibold transition-colors ${canAction
                        ? "bg-mocha text-ivory hover:bg-mocha-dark"
                        : "border border-mocha text-mocha hover:bg-mocha hover:text-ivory"
                        }`}
                    >
                      {canAction ? "Tinjau" : "Detail"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Pagination */}
          <nav
            aria-label="Halaman daftar pengajuan"
            className="flex flex-wrap items-center justify-between gap-3 text-xs text-warm-gray-dark"
          >
            <p>
              Menampilkan {startIndex + 1}–{startIndex + pageItems.length} dari{" "}
              {sortedRequests.length} pengajuan
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage(currentPage - 1)}
                disabled={currentPage <= 1}
                className="min-h-10 cursor-pointer rounded-xl border border-beige bg-white px-3.5 py-1.5 font-semibold text-espresso hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <span className="px-1 font-semibold text-espresso">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage(currentPage + 1)}
                disabled={currentPage >= totalPages}
                className="min-h-10 cursor-pointer rounded-xl border border-beige bg-white px-3.5 py-1.5 font-semibold text-espresso hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          </nav>
        </>
      )}

      <CustomCakeReviewDialog
        request={selectedRequest}
        onClose={() => setSelectedRequestId(null)}
        onReviewed={async (msg) => {
          setFeedbackMessage(msg);
          await fetchRequests();
        }}
      />

      {/* Jendela pratinjau gambar referensi */}
      <dialog
        ref={previewDialogRef}
        aria-label="Pratinjau gambar referensi"
        onClose={() => {
          setPreview(null);
          setIsZoomed(false);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) previewDialogRef.current?.close();
        }}
        className="m-auto max-h-[92dvh] w-[min(94vw,56rem)] overflow-hidden rounded-2xl border border-gold/40 bg-espresso p-0 text-ivory shadow-2xl backdrop:bg-black/70"
      >
        {preview && (
          <div>
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <p className="truncate text-sm font-semibold">{preview.title}</p>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={preview.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold hover:bg-white/10"
                >
                  Buka di tab baru
                </a>
                <button
                  type="button"
                  autoFocus
                  onClick={() => previewDialogRef.current?.close()}
                  aria-label="Tutup pratinjau"
                  className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-white/20 hover:bg-white/10"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="max-h-[78dvh] overflow-auto bg-black/30 p-3">
              <img
                src={preview.url}
                alt={preview.title}
                onClick={() => setIsZoomed((z) => !z)}
                className={
                  isZoomed
                    ? "w-[200%] max-w-none cursor-zoom-out"
                    : "mx-auto max-h-[72dvh] w-auto max-w-full cursor-zoom-in rounded-lg object-contain"
                }
              />
            </div>
            <p className="px-4 pb-3 text-center text-[11px] text-ivory/60">
              Klik gambar untuk memperbesar atau memperkecil.
            </p>
          </div>
        )}
      </dialog>
    </section>
  );
}