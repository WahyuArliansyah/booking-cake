// =============================================================
// VERIFIKASI PEMBAYARAN & AUDIT TRANSAKSI (CASHIER & OWNER)
// Sesuai PRD §7.4, §10.2, & §15 No. 16
// =============================================================

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { toApiError } from "../api/api-client";
import {
  confirmCashPaymentApi,
  correctPaymentStatusApi,
  getErrorStatus,
  listManagePaymentsApi,
} from "../api/staff-api";
import { AlertIcon, CheckCircleIcon } from "../components/Icons";
import { useAuth } from "../context/AuthContext";
import type { PaymentMethod } from "../types/payment";
import type {
  ManagedPayment,
  PaymentRowStatus,
  PaymentRowType,
} from "../types/staff";
import {
  formatDateTime,
  ORDER_STATUS_META,
  PAYMENT_STATUS_LABEL,
} from "../utils/order-helpers";
import { formatRupiah } from "../utils/product-helpers";

interface StaffPaymentsPageProps {
  panelMode?: "cashier" | "owner";
}

const PAYMENT_STATUS_TABS: Array<{ id: "" | PaymentRowStatus; label: string }> = [
  { id: "", label: "Semua Transaksi" },
  { id: "pending", label: "Menunggu Verifikasi" },
  { id: "paid", label: "Lunas (Paid)" },
  { id: "failed", label: "Gagal" },
  { id: "refunded", label: "Refund" },
];

const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: "Tunai di Toko",
  bank: "Bank BCA (Simulasi)",
  va: "Virtual Account (Simulasi)",
};

export default function StaffPaymentsPage({
  panelMode = "cashier",
}: StaffPaymentsPageProps) {
  const { user } = useAuth();
  const isOwner = user?.role === "owner";

  const confirmDialogRef = useRef<HTMLDialogElement>(null);
  const correctDialogRef = useRef<HTMLDialogElement>(null);

  const [payments, setPayments] = useState<ManagedPayment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<"" | PaymentRowStatus>("");
  const [methodFilter, setMethodFilter] = useState<"" | PaymentMethod>("");
  const [typeFilter, setTypeFilter] = useState<"" | PaymentRowType>("");
  const [searchQuery, setSearchQuery] = useState("");

  const [confirmTarget, setConfirmTarget] = useState<ManagedPayment | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);

  const [correctTarget, setCorrectTarget] = useState<ManagedPayment | null>(null);
  const [correctStatus, setCorrectStatus] = useState<"failed" | "refunded">("failed");
  const [correctReason, setCorrectReason] = useState("");
  const [correctError, setCorrectError] = useState<string | null>(null);
  const [isCorrecting, setIsCorrecting] = useState(false);

  const fetchPayments = useCallback(async () => {
    try {
      const { data } = await listManagePaymentsApi({
        status: statusFilter || undefined,
        method: methodFilter || undefined,
        type: typeFilter || undefined,
        search: searchQuery.trim() || undefined,
      });
      setPayments(data.data ?? []);
      setLoadError(null);
    } catch (err) {
      setLoadError(toApiError(err).message);
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, methodFilter, typeFilter, searchQuery]);

  useEffect(() => {
    let cancelled = false;
    const loadInitial = async () => {
      try {
        const { data } = await listManagePaymentsApi({
          status: statusFilter || undefined,
          method: methodFilter || undefined,
          type: typeFilter || undefined,
          search: searchQuery.trim() || undefined,
        });
        if (!cancelled) {
          setPayments(data.data ?? []);
          setLoadError(null);
        }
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
  }, [statusFilter, methodFilter, typeFilter, searchQuery]);

  const openConfirmDialog = (payment: ManagedPayment) => {
    setConfirmTarget(payment);
    setFeedbackMessage(null);
    confirmDialogRef.current?.showModal();
  };

  const closeConfirmDialog = () => {
    if (isConfirming) return;
    confirmDialogRef.current?.close();
    setConfirmTarget(null);
  };

  const handleConfirmCash = async () => {
    if (!confirmTarget || isConfirming) return;

    setIsConfirming(true);
    setLoadError(null);
    try {
      const { data } = await confirmCashPaymentApi(confirmTarget.id);
      confirmDialogRef.current?.close();
      setConfirmTarget(null);
      setFeedbackMessage(
        data.message ?? "Penerimaan pembayaran tunai berhasil dikonfirmasi."
      );
      await fetchPayments();
    } catch (err) {
      const msg = toApiError(err).message;
      confirmDialogRef.current?.close();
      setConfirmTarget(null);
      setLoadError(msg);
      if (getErrorStatus(err) === 409) {
        await fetchPayments();
      }
    } finally {
      setIsConfirming(false);
    }
  };

  const openCorrectDialog = (payment: ManagedPayment) => {
    setCorrectTarget(payment);
    setCorrectStatus("failed");
    setCorrectReason("");
    setCorrectError(null);
    correctDialogRef.current?.showModal();
  };

  const closeCorrectDialog = () => {
    if (isCorrecting) return;
    correctDialogRef.current?.close();
    setCorrectTarget(null);
  };

  const handleSubmitCorrection = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!correctTarget || isCorrecting) return;

    const trimmedReason = correctReason.trim();
    if (trimmedReason.length < 5) {
      setCorrectError("Alasan koreksi wajib diisi minimal 5 karakter.");
      return;
    }

    setIsCorrecting(true);
    setCorrectError(null);

    try {
      const { data } = await correctPaymentStatusApi(correctTarget.id, {
        new_status: correctStatus,
        reason: trimmedReason,
      });
      correctDialogRef.current?.close();
      setCorrectTarget(null);
      setFeedbackMessage(
        data.message ?? "Status pembayaran berhasil dikoreksi oleh Owner."
      );
      await fetchPayments();
    } catch (err) {
      setCorrectError(toApiError(err).message);
    } finally {
      setIsCorrecting(false);
    }
  };

  const handleResetFilters = () => {
    setStatusFilter("");
    setMethodFilter("");
    setTypeFilter("");
    setSearchQuery("");
  };

  return (
    <section className="space-y-6">
      <header className="rounded-2xl border border-beige bg-white p-6 shadow-xs">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-mocha">
          {panelMode === "owner" ? "Verifikasi & Audit" : "Verifikasi"}
        </p>
        <h1 className="mt-1.5 font-serif text-2xl font-medium tracking-tight text-espresso sm:text-3xl">
          Verifikasi Pembayaran
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-warm-gray-dark">
          Konfirmasi penerimaan uang tunai di kasir dan pantau status seluruh
          pembayaran DP 50% maupun pelunasan customer.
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

      {/* Filter Pencarian & Dropdown */}
      <div className="grid gap-3 rounded-2xl border border-beige bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label htmlFor="payment-status-filter" className="mb-1 block text-xs font-semibold text-espresso">
            Status Pembayaran
          </label>
          <div className="relative">
            <select
              id="payment-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "" | PaymentRowStatus)}
              className="min-h-11 w-full cursor-pointer appearance-none rounded-xl border border-beige bg-ivory/40 py-2 pl-3.5 pr-10 text-sm text-espresso focus:border-mocha focus:outline-none"
            >
              {PAYMENT_STATUS_TABS.map((tab) => (
                <option key={tab.id || "all"} value={tab.id}>
                  {tab.label}
                </option>
              ))}
            </select>
            <svg
              viewBox="0 0 20 20"
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-warm-gray-dark"
            >
              <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
        <search>
          <label htmlFor="payment-search" className="mb-1 block text-xs font-semibold text-espresso">
            Cari Ref / Order / Customer
          </label>
          <input
            id="payment-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="No. order, referensi, nama..."
            className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3.5 text-sm text-espresso placeholder:text-warm-gray"
          />
        </search>

        <div>
          <label htmlFor="payment-method-filter" className="mb-1 block text-xs font-semibold text-espresso">
            Metode Pembayaran
          </label>
          <select
            id="payment-method-filter"
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as "" | PaymentMethod)}
            className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3.5 text-sm text-espresso"
          >
            <option value="">Semua Metode</option>
            <option value="cash">Tunai di Toko</option>
            <option value="bank">Bank BCA (Simulasi)</option>
            <option value="va">Virtual Account (Simulasi)</option>
          </select>
        </div>

        <div>
          <label htmlFor="payment-type-filter" className="mb-1 block text-xs font-semibold text-espresso">
            Tipe Tagihan
          </label>
          <select
            id="payment-type-filter"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "" | PaymentRowType)}
            className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3.5 text-sm text-espresso"
          >
            <option value="">Semua Tipe</option>
            <option value="dp">DP 50%</option>
            <option value="final">Pelunasan</option>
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

      {/* Tabel Transaksi Pembayaran */}
      <div className="overflow-hidden rounded-2xl border border-beige bg-white shadow-xs">
        {isLoading ? (
          <div className="space-y-3 p-6" role="status" aria-label="Memuat transaksi pembayaran">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-14 animate-pulse rounded-xl bg-ivory" />
            ))}
          </div>
        ) : payments.length === 0 ? (
          <div className="p-10 text-center">
            <h2 className="font-serif text-xl font-semibold text-espresso">
              Belum ada transaksi pembayaran
            </h2>
            <p className="mt-1.5 text-sm text-warm-gray-dark">
              Transaksi pembayaran yang masuk akan tampil di sini sesuai filter Anda.
            </p>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="staff-payments-table-caption"
            className="responsive-table-wrapper"
          >
            <table className="responsive-table w-full border-collapse text-left text-sm">
              <caption id="staff-payments-table-caption" className="sr-only">
                Daftar transaksi pembayaran pesanan
              </caption>
              <thead>
                <tr className="border-b border-beige bg-ivory/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-warm-gray-dark">
                  <th scope="col" className="px-5 py-3">Referensi &amp; Order</th>
                  <th scope="col" className="px-4 py-3">Customer</th>
                  <th scope="col" className="px-4 py-3">Tipe &amp; Metode</th>
                  <th scope="col" className="px-4 py-3">Nominal</th>
                  <th scope="col" className="px-4 py-3">Status Bayar</th>
                  <th scope="col" className="px-4 py-3">Waktu</th>
                  <th scope="col" className="w-px whitespace-nowrap px-5 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-beige/70">
                {payments.map((p) => {
                  const canConfirmCash =
                    p.payment_method === "cash" && p.payment_status === "pending";
                  const canCorrect = isOwner && p.payment_status === "paid";
                  const orderMeta = p.order
                    ? ORDER_STATUS_META[p.order.order_status]
                    : null;

                  return (
                    <tr key={p.id} className="hover:bg-ivory/40">
                      <th scope="row" className="px-5 py-4 text-left text-xs">
                        <p className="font-mono font-bold text-espresso">
                          {p.reference_number ?? "-"}
                        </p>
                        {p.order && (
                          <p className="mt-1 font-mono text-[11px] text-mocha">
                            {p.order.order_number}
                          </p>
                        )}
                      </th>

                      <td data-label="Customer" className="px-4 py-4 text-xs">
                        <p className="font-semibold text-espresso">
                          {p.order?.customer?.full_name ?? "Customer"}
                        </p>
                        {orderMeta && (
                          <p className="mt-0.5 text-[11px] text-warm-gray-dark">
                            Order: {orderMeta.label}
                          </p>
                        )}
                      </td>

                      <td data-label="Tipe & Metode" className="px-4 py-4 text-xs">
                        <p className="font-semibold text-espresso">
                          {p.payment_type === "dp" ? "DP 50%" : "Pelunasan"}
                        </p>
                        <p className="text-warm-gray-dark">
                          {METHOD_LABEL[p.payment_method] ?? p.payment_method}
                        </p>
                      </td>

                      <td data-label="Nominal" className="px-4 py-4 text-xs font-bold text-mocha">
                        {formatRupiah(Number(p.amount))}
                      </td>

                      <td data-label="Status Bayar" className="px-4 py-4 text-xs">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${p.payment_status === "paid"
                            ? "bg-success/15 text-success"
                            : p.payment_status === "pending"
                              ? "bg-warning/15 text-warning"
                              : p.payment_status === "failed"
                                ? "bg-error/15 text-error"
                                : "bg-beige text-warm-gray-dark"
                            }`}
                        >
                          {PAYMENT_STATUS_LABEL[p.payment_status]}
                        </span>
                      </td>

                      <td data-label="Waktu" className="px-4 py-4 text-xs text-warm-gray-dark">
                        {formatDateTime(p.paid_at ?? p.created_at)}
                      </td>

                      <td data-label="Aksi" className="w-px whitespace-nowrap px-5 py-4 text-center">
                        <div className="inline-flex items-center gap-2">
                          {canConfirmCash && (
                            <button
                              type="button"
                              onClick={() => openConfirmDialog(p)}
                              className="min-h-10 cursor-pointer rounded-xl bg-success px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                            >
                              Konfirmasi Tunai
                            </button>
                          )}
                          {canCorrect && (
                            <button
                              type="button"
                              onClick={() => openCorrectDialog(p)}
                              className="min-h-10 cursor-pointer rounded-xl border border-error/50 px-3 py-1.5 text-xs font-semibold text-error hover:bg-error/10"
                            >
                              Koreksi
                            </button>
                          )}
                          {!canConfirmCash && !canCorrect && (
                            <span className="text-xs text-warm-gray">—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Konfirmasi Pembayaran Tunai */}
      <dialog
        ref={confirmDialogRef}
        aria-labelledby="confirm-cash-title"
        onCancel={(e) => {
          if (isConfirming) e.preventDefault();
          else closeConfirmDialog();
        }}
        className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-beige bg-white p-6 text-espresso shadow-xl"
      >
        <h2 id="confirm-cash-title" className="font-serif text-xl font-semibold">
          Konfirmasi Penerimaan Uang Tunai?
        </h2>
        {confirmTarget && (
          <div className="mt-3 space-y-1.5 rounded-xl border border-beige bg-ivory/60 p-4 text-xs">
            <p>
              Pesanan:{" "}
              <strong className="font-mono">
                {confirmTarget.order?.order_number ?? "-"}
              </strong>
            </p>
            <p>
              Customer:{" "}
              <strong>{confirmTarget.order?.customer?.full_name ?? "-"}</strong>
            </p>
            <p>
              Jenis:{" "}
              <strong>
                {confirmTarget.payment_type === "dp" ? "DP 50%" : "Pelunasan"}
              </strong>
            </p>
            <p>
              Nominal diterima:{" "}
              <strong className="text-sm text-mocha">
                {formatRupiah(Number(confirmTarget.amount))}
              </strong>
            </p>
          </div>
        )}
        <p className="mt-3 text-xs leading-relaxed text-warm-gray-dark">
          Pastikan uang tunai sudah diterima dengan jumlah yang sesuai sebelum
          menekan tombol konfirmasi.
        </p>

        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <button
            type="button"
            autoFocus
            disabled={isConfirming}
            onClick={closeConfirmDialog}
            className="min-h-11 cursor-pointer rounded-xl border border-beige px-4 py-2 text-xs font-semibold text-espresso hover:bg-ivory disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isConfirming}
            onClick={() => void handleConfirmCash()}
            className="min-h-11 cursor-pointer rounded-xl bg-success px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {isConfirming ? "Mengonfirmasi..." : "Ya, Uang Tunai Sudah Diterima"}
          </button>
        </div>
      </dialog>

      {/* Modal Koreksi Pembayaran (Khusus Owner — PRD §15 No. 16) */}
      <dialog
        ref={correctDialogRef}
        aria-labelledby="correct-payment-title"
        onCancel={(e) => {
          if (isCorrecting) e.preventDefault();
          else closeCorrectDialog();
        }}
        className="m-auto w-[min(92vw,30rem)] rounded-2xl border border-beige bg-white p-6 text-espresso shadow-xl"
      >
        <h2 id="correct-payment-title" className="font-serif text-xl font-semibold">
          Koreksi Status Pembayaran
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-warm-gray-dark">
          Fitur khusus Owner untuk mengoreksi kesalahan konfirmasi pembayaran dan
          mencatatnya ke audit log.
        </p>

        <form onSubmit={handleSubmitCorrection} className="mt-4 space-y-4">
          {correctError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-error/40 bg-error/[0.08] px-3.5 py-2.5 text-xs text-espresso"
            >
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-error" />
              <span>{correctError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="correct-new-status"
              className="mb-1.5 block text-xs font-semibold text-espresso"
            >
              Ubah Status Menjadi
            </label>
            <select
              id="correct-new-status"
              value={correctStatus}
              onChange={(e) =>
                setCorrectStatus(e.target.value as "failed" | "refunded")
              }
              className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3.5 text-sm text-espresso"
            >
              <option value="failed">Gagal (Failed)</option>
              <option value="refunded">Dana Dikembalikan (Refunded)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="correct-reason"
              className="mb-1.5 block text-xs font-semibold text-espresso"
            >
              Alasan Koreksi (Wajib min. 5 karakter)
            </label>
            <textarea
              id="correct-reason"
              rows={3}
              required
              minLength={5}
              maxLength={300}
              value={correctReason}
              onChange={(e) => setCorrectReason(e.target.value)}
              placeholder="Contoh: Salah konfirmasi nominal tunai oleh kasir..."
              className="w-full rounded-xl border border-beige bg-ivory/40 p-3 text-sm text-espresso placeholder:text-warm-gray"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2.5">
            <button
              type="button"
              disabled={isCorrecting}
              onClick={closeCorrectDialog}
              className="min-h-11 cursor-pointer rounded-xl border border-beige px-4 py-2 text-xs font-semibold text-espresso hover:bg-ivory disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isCorrecting}
              className="min-h-11 cursor-pointer rounded-xl bg-error px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {isCorrecting ? "Menyimpan..." : "Simpan Koreksi"}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
