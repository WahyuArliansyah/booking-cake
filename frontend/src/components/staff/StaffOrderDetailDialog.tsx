// =============================================================
// MODAL DETAIL & KELOLA PESANAN (CASHIER & OWNER)
// Sesuai PRD §5.2, §5.3, §7.4, §8.1, §8.2, & §15 No. 14, 15, 19
// =============================================================

import { useEffect, useMemo, useRef, useState } from "react";
import { toApiError } from "../../api/api-client";
import {
  collectFinalCashPaymentApi,
  confirmCashPaymentApi,
  getErrorStatus,
  updateOrderStatusApi,
} from "../../api/staff-api";
import { AlertIcon, CheckCircleIcon } from "../Icons";
import type { OrderStatus } from "../../types/order";
import type { StaffOrder, UpdatableOrderStatus } from "../../types/staff";
import {
  extractCustomRequest,
  formatDateTime,
  formatJam,
  formatTanggal,
  ORDER_STATUS_META,
  ORDER_TYPE_LABEL,
  PAYMENT_STATUS_LABEL,
} from "../../utils/order-helpers";
import { formatRupiah } from "../../utils/product-helpers";

interface StaffOrderDetailDialogProps {
  order: StaffOrder | null;
  onClose: () => void;
  onOrderUpdated: (updated: StaffOrder, message: string) => void;
  onReloadRequired: (message: string) => Promise<void>;
}

const FORWARD_ACTIONS: Partial<
  Record<
    OrderStatus,
    Array<{ target: UpdatableOrderStatus; label: string; toneClass: string }>
  >
> = {
  pending_confirmation: [
    {
      target: "confirmed",
      label: "Konfirmasi Pesanan",
      toneClass: "bg-mocha text-ivory hover:bg-mocha-dark",
    },
  ],
  confirmed: [
    {
      target: "in_progress",
      label: "Mulai Proses Kue",
      toneClass: "bg-mocha text-ivory hover:bg-mocha-dark",
    },
    {
      target: "ready_for_pickup",
      label: "Tandai Siap Diambil",
      toneClass: "border border-mocha text-mocha hover:bg-ivory",
    },
  ],
  in_progress: [
    {
      target: "ready_for_pickup",
      label: "Tandai Siap Diambil",
      toneClass: "bg-mocha text-ivory hover:bg-mocha-dark",
    },
  ],
  ready_for_pickup: [
    {
      target: "completed",
      label: "Tandai Pesanan Selesai",
      toneClass: "bg-success text-white hover:opacity-90",
    },
  ],
};

export default function StaffOrderDetailDialog({
  order,
  onClose,
  onOrderUpdated,
  onReloadRequired,
}: StaffOrderDetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [statusNotes, setStatusNotes] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [localMessage, setLocalMessage] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (order) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [order]);

  const sortedHistory = useMemo(() => {
    const list = [...(order?.order_status_history ?? [])];
    return list.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  }, [order?.order_status_history]);

  const handleClose = () => {
    if (busyAction) return;
    setStatusNotes("");
    setLocalMessage(null);
    setLocalError(null);
    onClose();
  };

  if (!order) {
    return <dialog ref={dialogRef} aria-hidden="true" className="hidden" />;
  }

  const payments = order.payments ?? [];
  const items = order.order_items ?? [];
  const paidPayments = payments.filter((p) => p.payment_status === "paid");
  const totalPaid = paidPayments.reduce((sum, p) => sum + Number(p.amount), 0);
  const dpPaid = paidPayments.some((p) => p.payment_type === "dp");
  const finalPaid = paidPayments.some((p) => p.payment_type === "final");
  const pendingCashPayments = payments.filter(
    (p) => p.payment_method === "cash" && p.payment_status === "pending"
  );
  const isFullySettled =
    dpPaid &&
    (Number(order.remaining_amount) <= 0 ||
      finalPaid ||
      totalPaid >= Number(order.total_amount));

  const canCollectFinalCash =
    ["confirmed", "in_progress", "ready_for_pickup"].includes(order.order_status) &&
    dpPaid &&
    !finalPaid &&
    Number(order.remaining_amount) > 0 &&
    pendingCashPayments.every((p) => p.payment_type !== "final");

  const forwardButtons = FORWARD_ACTIONS[order.order_status] ?? [];
  const canCancel = !["completed", "cancelled"].includes(order.order_status);
  const requiresCancelReason =
    order.order_status === "in_progress" ||
    order.order_status === "ready_for_pickup";

  const statusMeta = ORDER_STATUS_META[order.order_status];

  const handleConfirmCash = async (paymentId: string) => {
    if (busyAction) return;
    setBusyAction(`cash-${paymentId}`);
    setLocalError(null);
    setLocalMessage(null);

    try {
      const { data } = await confirmCashPaymentApi(paymentId);
      const msg = data.message ?? "Pembayaran tunai berhasil dikonfirmasi.";
      setLocalMessage(msg);
      await onReloadRequired(msg);
    } catch (err) {
      if (getErrorStatus(err) === 409) {
        const msg = toApiError(err).message;
        setLocalError(msg);
        await onReloadRequired(msg);
      } else {
        setLocalError(toApiError(err).message);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCollectFinalCash = async () => {
    if (busyAction) return;
    setBusyAction("collect-final");
    setLocalError(null);
    setLocalMessage(null);

    try {
      const { data } = await collectFinalCashPaymentApi(order.id);
      const msg = data.message ?? "Pelunasan tunai berhasil dicatat.";
      setLocalMessage(msg);
      await onReloadRequired(msg);
    } catch (err) {
      setLocalError(toApiError(err).message);
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateStatus = async (target: UpdatableOrderStatus) => {
    if (busyAction) return;

    const trimmedNote = statusNotes.trim();
    if (target === "cancelled" && requiresCancelReason && trimmedNote.length < 5) {
      setLocalError(
        "Pembatalan pesanan yang sudah diproduksi wajib mengisi catatan/alasan minimal 5 karakter."
      );
      return;
    }

    setBusyAction(`status-${target}`);
    setLocalError(null);
    setLocalMessage(null);

    try {
      const { data } = await updateOrderStatusApi(order.id, {
        new_status: target,
        notes: trimmedNote || undefined,
      });

      const msg = data.message ?? "Status pesanan berhasil diperbarui.";
      setStatusNotes("");
      if (data.data) {
        onOrderUpdated(data.data, msg);
      } else {
        await onReloadRequired(msg);
      }
      setLocalMessage(msg);
    } catch (err) {
      const errMsg = toApiError(err).message;
      setLocalError(errMsg);
      if (getErrorStatus(err) === 409) {
        await onReloadRequired(errMsg);
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="staff-order-dialog-title"
      onCancel={(e) => {
        if (busyAction) e.preventDefault();
        else handleClose();
      }}
      className="m-auto max-h-[90dvh] w-[min(100%-1.5rem,52rem)] overflow-y-auto rounded-2xl border border-beige bg-white p-0 text-espresso shadow-2xl"
    >
      {/* Header Modal */}
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-beige bg-white px-5 py-4 sm:px-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2
              id="staff-order-dialog-title"
              className="font-mono text-lg font-bold text-espresso sm:text-xl"
            >
              {order.order_number}
            </h2>
            <span
              className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
            >
              {statusMeta.label}
            </span>
          </div>
          <p className="mt-1 text-xs text-warm-gray-dark">
            Ambil: <strong className="text-espresso">{formatTanggal(order.pickup_date)}</strong> ·{" "}
            {formatJam(order.pickup_time)} WIB · Dibuat {formatDateTime(order.created_at)}
          </p>
        </div>

        <button
          type="button"
          onClick={handleClose}
          disabled={Boolean(busyAction)}
          aria-label="Tutup detail pesanan"
          className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-beige text-warm-gray-dark hover:bg-ivory hover:text-espresso disabled:opacity-40"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        {localMessage && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-success/40 bg-success/[0.08] px-4 py-3 text-xs text-espresso"
          >
            <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            <span>{localMessage}</span>
          </div>
        )}

        {localError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-error/40 bg-error/[0.08] px-4 py-3 text-xs text-espresso"
          >
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-error" />
            <span>{localError}</span>
          </div>
        )}

        {/* Info Customer & Catatan */}
        <section className="grid gap-4 rounded-2xl border border-beige bg-ivory/40 p-4 text-xs sm:grid-cols-2">
          <div>
            <p className="font-semibold uppercase tracking-wide text-warm-gray-dark">
              Data Customer
            </p>
            <p className="mt-1 text-sm font-bold text-espresso">
              {order.customer?.full_name ?? "Customer"}
            </p>
            <p className="text-warm-gray-dark">{order.customer?.email ?? "-"}</p>
            <p className="text-warm-gray-dark">
              Telp: {order.customer?.phone ?? "-"}
            </p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wide text-warm-gray-dark">
              Catatan Pesanan
            </p>
            <p className="mt-1 whitespace-pre-line text-sm text-espresso">
              {order.notes || "Tidak ada catatan."}
            </p>
          </div>
        </section>

        {/* Item Kue */}
        <section className="space-y-2.5">
          <h3 className="text-sm font-bold text-espresso">Daftar Item Kue</h3>
          <div className="space-y-2.5">
            {items.map((item) => {
              const customReq = extractCustomRequest(item);
              const variantText = [
                item.variant_snapshot?.variant_name,
                item.variant_snapshot?.size,
                item.variant_snapshot?.flavor,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-beige bg-white p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="rounded bg-ivory px-2 py-0.5 text-[11px] font-semibold text-mocha">
                        {ORDER_TYPE_LABEL[item.order_type]}
                      </span>
                      <p className="mt-1.5 text-sm font-bold text-espresso">
                        {item.product_name_snapshot}
                      </p>
                      {variantText && (
                        <p className="text-warm-gray-dark">{variantText}</p>
                      )}
                      {item.item_notes && (
                        <p className="mt-1 text-warm-gray-dark">
                          Catatan: <span className="text-espresso">{item.item_notes}</span>
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-warm-gray-dark">
                        {item.quantity} pcs
                        {Number(item.unit_price) > 0
                          ? ` × ${formatRupiah(Number(item.unit_price))}`
                          : ""}
                      </p>
                      <p className="font-bold text-espresso">
                        {Number(item.subtotal) > 0
                          ? formatRupiah(Number(item.subtotal))
                          : "Belum ditetapkan"}
                      </p>
                    </div>
                  </div>

                  {customReq && (
                    <div className="mt-3 rounded-lg border border-beige/80 bg-ivory/50 p-3 space-y-1.5">
                      <p className="font-semibold text-mocha">
                        Custom Cake ({customReq.approval_status})
                      </p>
                      <p>
                        Rasa: <strong>{customReq.flavor_request}</strong> · Ukuran:{" "}
                        <strong>{customReq.size_request}</strong>
                      </p>
                      <p className="text-espresso">{customReq.design_description}</p>
                      {customReq.reference_image_url && (
                        <a
                          href={customReq.reference_image_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block font-semibold text-mocha underline"
                        >
                          Lihat Gambar Referensi
                        </a>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Verifikasi & Ringkasan Pembayaran */}
        <section className="rounded-2xl border border-beige bg-ivory/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-espresso">
              Ringkasan &amp; Verifikasi Pembayaran
            </h3>
            <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
              <span
                className={`rounded-full px-2.5 py-0.5 ${
                  dpPaid ? "bg-success/15 text-success" : "bg-warning/15 text-warning"
                }`}
              >
                {dpPaid ? "DP 50% Lunas" : "DP Belum Lunas"}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 ${
                  isFullySettled
                    ? "bg-success/15 text-success"
                    : "bg-beige text-warm-gray-dark"
                }`}
              >
                {isFullySettled ? "Pelunasan Lunas" : "Belum Lunas 100%"}
              </span>
            </div>
          </div>

          <dl className="grid gap-2 text-xs sm:grid-cols-3">
            <div className="rounded-xl bg-white p-3 border border-beige/70">
              <dt className="text-warm-gray-dark">Total Pesanan</dt>
              <dd className="mt-0.5 text-sm font-bold text-espresso">
                {formatRupiah(Number(order.total_amount))}
              </dd>
            </div>
            <div className="rounded-xl bg-white p-3 border border-beige/70">
              <dt className="text-warm-gray-dark">DP Wajib (50%)</dt>
              <dd className="mt-0.5 text-sm font-bold text-mocha">
                {formatRupiah(Number(order.dp_amount))}
              </dd>
            </div>
            <div className="rounded-xl bg-white p-3 border border-beige/70">
              <dt className="text-warm-gray-dark">Sisa Pelunasan</dt>
              <dd className="mt-0.5 text-sm font-bold text-espresso">
                {formatRupiah(Number(order.remaining_amount))}
              </dd>
            </div>
          </dl>

          {payments.length > 0 && (
            <ul className="space-y-2 text-xs">
              {payments.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-beige bg-white px-3.5 py-2.5"
                >
                  <div>
                    <p className="font-semibold text-espresso">
                      {p.payment_type === "dp" ? "DP 50%" : "Pelunasan"} ·{" "}
                      <span className="uppercase">{p.payment_method}</span> ·{" "}
                      {formatRupiah(Number(p.amount))}
                    </p>
                    <p className="text-warm-gray-dark">
                      {PAYMENT_STATUS_LABEL[p.payment_status]}
                      {p.reference_number ? ` · Ref: ${p.reference_number}` : ""}
                    </p>
                  </div>

                  {p.payment_method === "cash" && p.payment_status === "pending" && (
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => void handleConfirmCash(p.id)}
                      className="min-h-10 cursor-pointer rounded-xl bg-success px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                    >
                      {busyAction === `cash-${p.id}`
                        ? "Mengonfirmasi..."
                        : "Konfirmasi Tunai Diterima"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {canCollectFinalCash && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/60 bg-white p-3.5 text-xs">
              <div>
                <p className="font-semibold text-espresso">
                  Customer melunasi sisa di toko?
                </p>
                <p className="text-warm-gray-dark">
                  Catat penerimaan tunai sebesar{" "}
                  <strong>{formatRupiah(Number(order.remaining_amount))}</strong>{" "}
                  sebelum menandai pesanan selesai.
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => void handleCollectFinalCash()}
                className="min-h-11 cursor-pointer rounded-xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory hover:bg-mocha-dark disabled:opacity-50"
              >
                {busyAction === "collect-final"
                  ? "Menyimpan..."
                  : "Catat Pelunasan Tunai"}
              </button>
            </div>
          )}
        </section>

        {/* Panel Update Status Pesanan */}
        {(forwardButtons.length > 0 || canCancel) && (
          <section className="rounded-2xl border border-beige bg-white p-4 space-y-4">
            <h3 className="text-sm font-bold text-espresso">
              Perbarui Status Pesanan
            </h3>

            <div>
              <label
                htmlFor="staff-status-notes"
                className="mb-1.5 block text-xs font-semibold text-espresso"
              >
                Catatan Perubahan Status{" "}
                {requiresCancelReason ? "(Wajib min. 5 karakter untuk pembatalan)" : "(Opsional)"}
              </label>
              <input
                id="staff-status-notes"
                type="text"
                maxLength={300}
                value={statusNotes}
                onChange={(e) => setStatusNotes(e.target.value)}
                placeholder="Contoh: Pesanan mulai dikerjakan tim pastry / Diterima tunai..."
                className="min-h-11 w-full rounded-xl border border-beige bg-ivory/30 px-3.5 text-sm text-espresso placeholder:text-warm-gray"
              />
            </div>

            {order.order_status === "pending_confirmation" && !dpPaid && (
              <p className="text-xs font-medium text-warning">
                Pesanan belum bisa dikonfirmasi karena DP 50% belum tercatat lunas (untuk
                Custom Cake, tunggu persetujuan harga &amp; DP customer; untuk Tunai,
                konfirmasi penerimaan tunai terlebih dahulu).
              </p>
            )}

            {order.order_status === "ready_for_pickup" && !isFullySettled && (
              <p className="text-xs font-medium text-warning">
                Pesanan belum bisa ditandai Selesai sebelum pelunasan sisa 50% tercatat
                lunas (PRD §8.1).
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2.5">
                {forwardButtons.map((btn) => {
                  const blocked =
                    (btn.target === "confirmed" && !dpPaid) ||
                    (btn.target === "completed" && !isFullySettled);

                  return (
                    <button
                      key={btn.target}
                      type="button"
                      disabled={Boolean(busyAction) || blocked}
                      onClick={() => void handleUpdateStatus(btn.target)}
                      className={`min-h-11 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${btn.toneClass}`}
                    >
                      {busyAction === `status-${btn.target}`
                        ? "Menyimpan..."
                        : btn.label}
                    </button>
                  );
                })}
              </div>

              {canCancel && (
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => void handleUpdateStatus("cancelled")}
                  className="min-h-11 cursor-pointer rounded-xl border border-error/50 px-4 py-2 text-xs font-semibold text-error hover:bg-error/10 disabled:opacity-50"
                >
                  {busyAction === "status-cancelled"
                    ? "Membatalkan..."
                    : "Batalkan Pesanan"}
                </button>
              )}
            </div>
          </section>
        )}

        {/* Riwayat Status */}
        <section className="space-y-2.5">
          <h3 className="text-sm font-bold text-espresso">Riwayat Perubahan Status</h3>
          {sortedHistory.length === 0 ? (
            <p className="text-xs text-warm-gray-dark">Belum ada catatan riwayat.</p>
          ) : (
            <ol className="space-y-3 border-l-2 border-beige pl-4 text-xs">
              {sortedHistory.map((h) => (
                <li key={h.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-mocha"
                  />
                  <p className="font-semibold text-espresso">
                    {ORDER_STATUS_META[h.new_status]?.label ?? h.new_status}
                  </p>
                  <p className="text-warm-gray-dark">{formatDateTime(h.created_at)}</p>
                  {h.notes && <p className="mt-0.5 text-espresso">{h.notes}</p>}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </dialog>
  );
}
