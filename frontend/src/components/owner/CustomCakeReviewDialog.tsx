// =============================================================
// MODAL PENINJAUAN CUSTOM CAKE (KHUSUS OWNER)
// Sesuai PRD §4.3, §6.3, & §15 No. 11–13
// =============================================================

import { useEffect, useRef, useState, type FormEvent } from "react";
import { toApiError } from "../../api/api-client";
import { getAvailableSlotsApi } from "../../api/production-slot-api";
import { reviewCustomCakeApi } from "../../api/staff-api";
import { AlertIcon } from "../Icons";
import type { ProductionSlot } from "../../types/production-slot";
import type { ManagedCustomRequest } from "../../types/staff";
import {
  CUSTOM_APPROVAL_META,
  formatDateTime,
  formatJam,
  formatTanggal,
  ORDER_STATUS_META,
} from "../../utils/order-helpers";
import { formatRupiah } from "../../utils/product-helpers";

interface CustomCakeReviewDialogProps {
  request: ManagedCustomRequest | null;
  onClose: () => void;
  onReviewed: (message: string) => Promise<void>;
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  const hh = String(dt.getHours()).padStart(2, "0");
  const mm = String(dt.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

export default function CustomCakeReviewDialog({
  request,
  onClose,
  onReviewed,
}: CustomCakeReviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [slots, setSlots] = useState<ProductionSlot[]>([]);
  const [decision, setDecision] = useState<"approved" | "revision" | "rejected">(
    "approved"
  );
  const [proposedPrice, setProposedPrice] = useState("");
  const [estimatedAt, setEstimatedAt] = useState("");
  const [slotId, setSlotId] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (request) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [request]);

  // Sinkronkan nilai form saat modal dibuka untuk request tertentu
  const [syncedId, setSyncedId] = useState<string | null>(null);
  if (request && request.id !== syncedId) {
    setSyncedId(request.id);
    setDecision(
      request.approval_status === "revision" ? "revision" : "approved"
    );
    setProposedPrice(
      request.proposed_price !== null ? String(request.proposed_price) : ""
    );
    setEstimatedAt(toDatetimeLocalValue(request.estimated_completion_at));
    setSlotId(request.order?.production_slot_id ?? "");
    setNotes("");
    setFormError(null);
  } else if (!request && syncedId !== null) {
    setSyncedId(null);
  }

  useEffect(() => {
    let cancelled = false;
    const loadSlots = async () => {
      try {
        const { data } = await getAvailableSlotsApi();
        if (!cancelled) setSlots(data.data ?? []);
      } catch {
        // Jika gagal memuat slot, Owner tetap dapat meninjau tanpa mengubah slot
      }
    };
    void loadSlots();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleClose = () => {
    if (isSubmitting) return;
    setFormError(null);
    onClose();
  };

  if (!request) {
    return <dialog ref={dialogRef} aria-hidden="true" className="hidden" />;
  }

  const order = request.order;
  const qty = request.order_item?.quantity ?? 1;
  const canReview =
    order?.order_status === "pending_confirmation" &&
    request.approval_status !== "rejected";
  const approvalMeta = CUSTOM_APPROVAL_META[request.approval_status];
  const orderStatusMeta = order ? ORDER_STATUS_META[order.order_status] : null;

  const parsedPrice = Number(proposedPrice || "0");
  const totalPreview =
    Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice * qty : 0;
  const dpPreview = Math.round(totalPreview * 0.5);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canReview || isSubmitting) return;

    const trimmedNotes = notes.trim();

    if (decision === "approved") {
      if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
        setFormError("Harga penawaran per kue wajib diisi lebih dari Rp0.");
        return;
      }
    } else if (trimmedNotes.length < 5) {
      setFormError(
        decision === "rejected"
          ? "Alasan penolakan wajib diisi minimal 5 karakter agar customer mengetahuinya."
          : "Catatan permintaan revisi wajib diisi minimal 5 karakter."
      );
      return;
    }

    setIsSubmitting(true);
    setFormError(null);

    try {
      const { data } = await reviewCustomCakeApi(request.id, {
        decision,
        ...(decision === "approved"
          ? {
              proposed_price: Math.round(parsedPrice),
              estimated_completion_at: estimatedAt
                ? new Date(estimatedAt).toISOString()
                : null,
              production_slot_id: slotId ? slotId : null,
            }
          : {}),
        notes: trimmedNotes || undefined,
      });

      const msg = data.message ?? "Peninjauan Custom Cake berhasil disimpan.";
      await onReviewed(msg);
      onClose();
    } catch (err) {
      setFormError(toApiError(err).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="custom-review-title"
      onCancel={(e) => {
        if (isSubmitting) e.preventDefault();
        else handleClose();
      }}
      className="m-auto max-h-[90dvh] w-[min(100%-1.5rem,48rem)] overflow-y-auto rounded-2xl border border-beige bg-white p-0 text-espresso shadow-2xl"
    >
      {/* Header Modal */}
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-beige bg-white px-5 py-4 sm:px-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="custom-review-title"
              className="font-mono text-lg font-bold text-espresso sm:text-xl"
            >
              {order?.order_number ?? "Custom Cake"}
            </h2>
            <span
              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${approvalMeta.badgeClass}`}
            >
              {approvalMeta.label}
            </span>
          </div>
          {orderStatusMeta && (
            <p className="mt-1 text-xs text-warm-gray-dark">
              Status pesanan:{" "}
              <strong className="text-espresso">{orderStatusMeta.label}</strong>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleClose}
          disabled={isSubmitting}
          aria-label="Tutup modal peninjauan"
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
        {/* Data Customer & Jadwal Target */}
        <section className="grid gap-4 rounded-2xl border border-beige bg-ivory/40 p-4 text-xs sm:grid-cols-2">
          <div>
            <p className="font-semibold uppercase tracking-wide text-warm-gray-dark">
              Pemohon
            </p>
            <p className="mt-1 text-sm font-bold text-espresso">
              {order?.customer?.full_name ?? "Customer"}
            </p>
            <p className="text-warm-gray-dark">{order?.customer?.email ?? "-"}</p>
            <p className="text-warm-gray-dark">
              Telp: {order?.customer?.phone ?? "-"}
            </p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wide text-warm-gray-dark">
              Target Pengambilan &amp; Jumlah
            </p>
            <p className="mt-1 text-sm font-bold text-espresso">
              {formatTanggal(order?.pickup_date)} · {formatJam(order?.pickup_time)} WIB
            </p>
            <p className="text-warm-gray-dark">
              Jumlah pesanan: <strong className="text-espresso">{qty} kue</strong>
            </p>
            {request.production_slot && (
              <p className="mt-0.5 text-mocha">
                Slot terpilih: sisa kuota {request.production_slot.remaining_capacity}/
                {request.production_slot.capacity}
              </p>
            )}
          </div>
        </section>

        {/* Spesifikasi & Referensi Gambar */}
        <section className="space-y-3 rounded-2xl border border-beige bg-white p-4 text-xs">
          <h3 className="text-sm font-bold text-espresso">
            Spesifikasi Desain dari Customer
          </h3>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-ivory/50 p-3">
              <dt className="text-warm-gray-dark">Permintaan Rasa</dt>
              <dd className="mt-0.5 text-sm font-semibold text-espresso">
                {request.flavor_request}
              </dd>
            </div>
            <div className="rounded-xl bg-ivory/50 p-3">
              <dt className="text-warm-gray-dark">Ukuran / Tingkat Kue</dt>
              <dd className="mt-0.5 text-sm font-semibold text-espresso">
                {request.size_request}
              </dd>
            </div>
          </dl>

          <div>
            <p className="font-semibold text-warm-gray-dark">Deskripsi Desain</p>
            <p className="mt-1 whitespace-pre-line rounded-xl border border-beige/70 bg-ivory/30 p-3 text-sm leading-relaxed text-espresso">
              {request.design_description}
            </p>
          </div>

          {order?.notes && (
            <div>
              <p className="font-semibold text-warm-gray-dark">Catatan Customer</p>
              <p className="mt-1 text-sm text-espresso">{order.notes}</p>
            </div>
          )}

          {request.reference_image_url && (
            <div>
              <p className="mb-1.5 font-semibold text-warm-gray-dark">
                Referensi Gambar (Klik untuk memperbesar)
              </p>
              <a
                href={request.reference_image_url}
                target="_blank"
                rel="noreferrer"
                className="inline-block overflow-hidden rounded-xl border border-beige bg-ivory"
              >
                <img
                  src={request.reference_image_url}
                  alt="Referensi desain Custom Cake customer"
                  className="max-h-56 w-auto object-contain"
                />
              </a>
            </div>
          )}
        </section>

        {/* Form Keputusan Owner atau Info Read-Only */}
        {!canReview ? (
          <section className="rounded-2xl border border-beige bg-ivory/40 p-4 text-xs">
            <h3 className="text-sm font-bold text-espresso">Hasil Peninjauan</h3>
            {request.proposed_price !== null && (
              <p className="mt-1.5 text-sm text-espresso">
                Harga penawaran:{" "}
                <strong className="text-mocha">
                  {formatRupiah(Number(request.proposed_price))}/kue
                </strong>{" "}
                (Total {formatRupiah(Number(request.proposed_price) * qty)})
              </p>
            )}
            {request.estimated_completion_at && (
              <p className="mt-1 text-warm-gray-dark">
                Estimasi selesai: {formatDateTime(request.estimated_completion_at)}
              </p>
            )}
            {request.reviewed_at && (
              <p className="mt-1 text-warm-gray-dark">
                Ditinjau pada: {formatDateTime(request.reviewed_at)}
              </p>
            )}
            <p className="mt-2 text-warm-gray-dark">
              Pengajuan ini sudah tidak berada pada tahap peninjauan awal sehingga
              tidak dapat diubah lagi.
            </p>
          </section>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-beige bg-ivory/30 p-4 sm:p-5"
          >
            <h3 className="text-sm font-bold text-espresso">
              Keputusan Peninjauan Owner
            </h3>

            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-error/40 bg-error/[0.08] px-3.5 py-2.5 text-xs text-espresso"
              >
                <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-error" />
                <span>{formError}</span>
              </div>
            )}

            <fieldset>
              <legend className="mb-2 text-xs font-semibold text-espresso">
                Pilih Keputusan
              </legend>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {[
                  {
                    value: "approved" as const,
                    label: "Setujui & Beri Harga",
                    desc: "Kirim penawaran harga ke customer",
                  },
                  {
                    value: "revision" as const,
                    label: "Minta Revisi",
                    desc: "Customer perbaiki desain/detail",
                  },
                  {
                    value: "rejected" as const,
                    label: "Tolak Pengajuan",
                    desc: "Batalkan pengajuan + alasan",
                  },
                ].map((opt) => {
                  const checked = decision === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex min-h-14 cursor-pointer items-start gap-2.5 rounded-xl border-2 p-3 text-xs transition-colors ${
                        checked
                          ? "border-mocha bg-white"
                          : "border-beige bg-white/70 hover:border-gold"
                      }`}
                    >
                      <input
                        type="radio"
                        name="review_decision"
                        value={opt.value}
                        checked={checked}
                        onChange={() => {
                          setDecision(opt.value);
                          setFormError(null);
                        }}
                        className="mt-0.5 h-4 w-4 accent-mocha"
                      />
                      <div>
                        <span className="block font-bold text-espresso">
                          {opt.label}
                        </span>
                        <span className="text-[11px] text-warm-gray-dark">
                          {opt.desc}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {decision === "approved" && (
              <div className="space-y-4 border-t border-beige pt-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="review-proposed-price"
                      className="mb-1.5 block text-xs font-semibold text-espresso"
                    >
                      Harga Penawaran per Kue (Rp){" "}
                      <span className="text-error">*</span>
                    </label>
                    <input
                      id="review-proposed-price"
                      type="number"
                      min={1}
                      step={1000}
                      required
                      value={proposedPrice}
                      onChange={(e) => setProposedPrice(e.target.value)}
                      placeholder="Contoh: 450000"
                      className="min-h-11 w-full rounded-xl border border-beige bg-white px-3.5 text-sm text-espresso"
                    />
                    {totalPreview > 0 && (
                      <p className="mt-1.5 text-[11px] text-mocha">
                        Total ({qty} kue):{" "}
                        <strong>{formatRupiah(totalPreview)}</strong> · DP 50%:{" "}
                        <strong>{formatRupiah(dpPreview)}</strong>
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="review-estimated-at"
                      className="mb-1.5 block text-xs font-semibold text-espresso"
                    >
                      Estimasi Selesai (Opsional)
                    </label>
                    <input
                      id="review-estimated-at"
                      type="datetime-local"
                      value={estimatedAt}
                      onChange={(e) => setEstimatedAt(e.target.value)}
                      className="min-h-11 w-full rounded-xl border border-beige bg-white px-3.5 text-sm text-espresso"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="review-slot-id"
                    className="mb-1.5 block text-xs font-semibold text-espresso"
                  >
                    Tetapkan Slot Produksi (Opsional)
                  </label>
                  <select
                    id="review-slot-id"
                    value={slotId}
                    onChange={(e) => setSlotId(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-beige bg-white px-3.5 text-sm text-espresso"
                  >
                    <option value="">
                      Ikuti tanggal target customer ({formatTanggal(order?.pickup_date)} ·{" "}
                      {formatJam(order?.pickup_time)})
                    </option>
                    {slots.map((s) => (
                      <option
                        key={s.id}
                        value={s.id}
                        disabled={s.remaining_capacity < qty}
                      >
                        {formatTanggal(s.slot_date)} ({formatJam(s.start_time)}–
                        {formatJam(s.end_time)}) — Sisa {s.remaining_capacity}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="review-notes"
                className="mb-1.5 block text-xs font-semibold text-espresso"
              >
                {decision === "approved"
                  ? "Catatan Penawaran untuk Customer (Opsional)"
                  : decision === "revision"
                  ? "Catatan Permintaan Revisi (Wajib min. 5 karakter) *"
                  : "Alasan Penolakan (Wajib min. 5 karakter) *"}
              </label>
              <textarea
                id="review-notes"
                rows={3}
                maxLength={500}
                required={decision !== "approved"}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  decision === "approved"
                    ? "Contoh: Harga sudah termasuk topper akrilik & box eksklusif."
                    : decision === "revision"
                    ? "Contoh: Mohon kirim referensi warna pastel yang diinginkan dan pastikan ukuran kue."
                    : "Contoh: Jadwal produksi pada tanggal tersebut sudah penuh untuk desain 3 tingkat."
                }
                className="w-full rounded-xl border border-beige bg-white p-3 text-sm text-espresso placeholder:text-warm-gray"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleClose}
                className="min-h-11 cursor-pointer rounded-xl border border-beige bg-white px-4 py-2 text-xs font-semibold text-espresso hover:bg-ivory disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className={`min-h-11 cursor-pointer rounded-xl px-5 py-2 text-xs font-semibold text-white transition-opacity disabled:opacity-50 ${
                  decision === "rejected"
                    ? "bg-error hover:opacity-90"
                    : "bg-mocha hover:bg-mocha-dark"
                }`}
              >
                {isSubmitting
                  ? "Menyimpan..."
                  : decision === "approved"
                  ? "Kirim Penawaran Harga"
                  : decision === "revision"
                  ? "Kirim Permintaan Revisi"
                  : "Tolak Pengajuan"}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
