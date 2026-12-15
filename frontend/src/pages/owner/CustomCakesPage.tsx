// =============================================================
// HALAMAN PENINJAUAN CUSTOM CAKE (KHUSUS OWNER)
// Sesuai PRD §4.3, §6.3, & §10.3
// =============================================================

import { useCallback, useEffect, useState } from "react";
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

const STATUS_TABS: Array<{ id: "" | CustomApprovalStatus; label: string }> = [
  { id: "", label: "Semua Pengajuan" },
  { id: "pending", label: "Menunggu Tinjauan" },
  { id: "approved", label: "Disetujui / Penawaran" },
  { id: "revision", label: "Perlu Revisi" },
  { id: "rejected", label: "Ditolak" },
];

export default function CustomCakesPage() {
  const [requests, setRequests] = useState<ManagedCustomRequest[]>([]);
  const [counts, setCounts] = useState<CustomCountsByStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<"" | CustomApprovalStatus>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);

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

  const selectedRequest =
    requests.find((r) => r.id === selectedRequestId) ?? null;

  return (
    <section className="space-y-6">
      <header className="rounded-2xl border border-beige bg-white p-6 shadow-xs">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-mocha">
          Panel Owner · Bespoke Patisserie
        </p>
        <h1 className="mt-1.5 font-serif text-2xl font-medium tracking-tight text-espresso sm:text-3xl">
          Peninjauan Custom Cake
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-warm-gray-dark">
          Tinjau pengajuan desain Custom Cake dari customer, tetapkan harga penawaran
          serta estimasi pengerjaan, atau minta revisi/tolak dengan alasan jelas.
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

      {/* Filter Tab Status */}
      <div
        role="tablist"
        aria-label="Filter status pengajuan Custom Cake"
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

      {/* Pencarian */}
      <div className="rounded-2xl border border-beige bg-white p-4 shadow-xs">
        <search className="max-w-md">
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
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="No. order, nama customer, rasa, ukuran, atau desain..."
            className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3.5 text-sm text-espresso placeholder:text-warm-gray"
          />
        </search>
      </div>

      {/* Tabel Responsif Pengajuan Custom Cake */}
      <div className="overflow-hidden rounded-2xl border border-beige bg-white shadow-xs">
        {isLoading ? (
          <div className="space-y-3 p-6" role="status" aria-label="Memuat pengajuan Custom Cake">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-16 animate-pulse rounded-xl bg-ivory" />
            ))}
          </div>
        ) : requests.length === 0 ? (
          <div className="p-10 text-center">
            <h2 className="font-serif text-xl font-semibold text-espresso">
              Belum ada pengajuan Custom Cake
            </h2>
            <p className="mt-1.5 text-sm text-warm-gray-dark">
              Pengajuan Custom Cake dari customer akan muncul di sini untuk ditinjau.
            </p>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="custom-cakes-table-caption"
            className="responsive-table-wrapper"
          >
            <table className="responsive-table w-full border-collapse text-left text-sm">
              <caption id="custom-cakes-table-caption" className="sr-only">
                Daftar pengajuan Custom Cake untuk ditinjau Owner
              </caption>
              <thead>
                <tr className="border-b border-beige bg-ivory/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-warm-gray-dark">
                  <th scope="col" className="px-5 py-3">No. Pesanan</th>
                  <th scope="col" className="px-4 py-3">Customer</th>
                  <th scope="col" className="px-4 py-3">Spesifikasi Kue</th>
                  <th scope="col" className="px-4 py-3">Target Jadwal</th>
                  <th scope="col" className="px-4 py-3">Penawaran</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="w-px whitespace-nowrap px-5 py-3 text-center">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-beige/70">
                {requests.map((req) => {
                  const approvalMeta = CUSTOM_APPROVAL_META[req.approval_status];
                  const qty = req.order_item?.quantity ?? 1;
                  const canAction =
                    req.order?.order_status === "pending_confirmation" &&
                    req.approval_status !== "rejected";

                  return (
                    <tr key={req.id} className="hover:bg-ivory/40">
                      <th
                        scope="row"
                        className="px-5 py-4 text-left font-mono text-xs font-bold text-espresso"
                      >
                        {req.order?.order_number ?? "-"}
                      </th>

                      <td data-label="Customer" className="px-4 py-4 text-xs">
                        <p className="font-semibold text-espresso">
                          {req.order?.customer?.full_name ?? "Customer"}
                        </p>
                        <p className="text-warm-gray-dark">
                          {req.order?.customer?.phone ||
                            req.order?.customer?.email ||
                            "-"}
                        </p>
                      </td>

                      <td data-label="Spesifikasi" className="max-w-xs px-4 py-4 text-xs">
                        <div className="flex items-start gap-2.5">
                          {req.reference_image_url && (
                            <img
                              src={req.reference_image_url}
                              alt=""
                              className="h-11 w-11 shrink-0 rounded-lg border border-beige object-cover"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-espresso">
                              {req.flavor_request} · {req.size_request} ({qty} kue)
                            </p>
                            <p className="line-clamp-2 text-warm-gray-dark">
                              {req.design_description}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td data-label="Target Jadwal" className="px-4 py-4 text-xs">
                        <p className="font-semibold text-espresso">
                          {formatTanggal(req.order?.pickup_date)}
                        </p>
                        <p className="text-warm-gray-dark">
                          {formatJam(req.order?.pickup_time)} WIB
                        </p>
                      </td>

                      <td data-label="Penawaran" className="px-4 py-4 text-xs">
                        {req.proposed_price !== null ? (
                          <div>
                            <p className="font-bold text-mocha">
                              {formatRupiah(Number(req.proposed_price))}/kue
                            </p>
                            <p className="text-[11px] text-warm-gray-dark">
                              Total {formatRupiah(Number(req.proposed_price) * qty)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-warm-gray">Belum ada harga</span>
                        )}
                      </td>

                      <td data-label="Status" className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${approvalMeta.badgeClass}`}
                        >
                          {approvalMeta.label}
                        </span>
                      </td>

                      <td
                        data-label="Aksi"
                        className="w-px whitespace-nowrap px-5 py-4 text-center"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedRequestId(req.id)}
                          className={`min-h-10 cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                            canAction
                              ? "bg-mocha text-ivory hover:bg-mocha-dark"
                              : "border border-mocha text-mocha hover:bg-mocha hover:text-ivory"
                          }`}
                        >
                          {canAction ? "Tinjau" : "Detail"}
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

      <CustomCakeReviewDialog
        request={selectedRequest}
        onClose={() => setSelectedRequestId(null)}
        onReviewed={async (msg) => {
          setFeedbackMessage(msg);
          await fetchRequests();
        }}
      />
    </section>
  );
}
