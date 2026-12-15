// =============================================================
// DETAIL, RINGKASAN, TRACKING & AKSI PESANAN CUSTOMER
// Sesuai PRD §6.3, §7, §8, & §10.1
// =============================================================

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { toApiError } from "../../api/api-client";
import {
  acceptCustomQuotationApi,
  cancelMyOrderApi,
  getOrderDetailApi,
  reviseCustomCakeOrderApi,
  uploadCustomReferenceApi,
} from "../../api/order-api";
import { AlertIcon, ArrowLeftIcon, CheckCircleIcon } from "../../components/Icons";
import type { CustomRequest, Order } from "../../types/order";
import {
  CUSTOM_APPROVAL_META,
  extractCustomRequest,
  formatDateTime,
  formatJam,
  formatTanggal,
  getRemainingReservationText,
  ORDER_STATUS_META,
  ORDER_TYPE_LABEL,
  PAYMENT_STATUS_LABEL,
} from "../../utils/order-helpers";
import { formatRupiah } from "../../utils/product-helpers";

interface OrderDetailLocationState {
  justCreated?: boolean;
  justCreatedCustom?: boolean;
}

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const routeState = (location.state as OrderDetailLocationState | null) ?? null;

  const cancelDialogRef = useRef<HTMLDialogElement>(null);
  const acceptDialogRef = useRef<HTMLDialogElement>(null);
  const reviseDialogRef = useRef<HTMLDialogElement>(null);

  const [order, setOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [actionBanner, setActionBanner] = useState<string | null>(() => {
    if (routeState?.justCreated) {
      return "Pesanan berhasil dibuat dan stok/kuota telah diamankan selama 30 menit. Silakan lanjutkan pembayaran DP 50%.";
    }
    if (routeState?.justCreatedCustom) {
      return "Pengajuan Custom Cake berhasil dikirim. Mohon tunggu Owner meninjau desain dan menetapkan harga penawaran.";
    }
    return null;
  });
  const [actionError, setActionError] = useState<string | null>(null);

  const [cancelReason, setCancelReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);

  const [acceptTargetId, setAcceptTargetId] = useState<string | null>(null);
  const [isAccepting, setIsAccepting] = useState(false);

  const [reviseTargetId, setReviseTargetId] = useState<string | null>(null);
  const [reviseDesign, setReviseDesign] = useState("");
  const [reviseFlavor, setReviseFlavor] = useState("");
  const [reviseSize, setReviseSize] = useState("");
  const [reviseQty, setReviseQty] = useState(1);
  const [reviseExistingImg, setReviseExistingImg] = useState<string | null>(null);
  const [reviseFile, setReviseFile] = useState<File | null>(null);
  const [reviseNotes, setReviseNotes] = useState("");
  const [reviseError, setReviseError] = useState<string | null>(null);
  const [isRevising, setIsRevising] = useState(false);

  const fetchOrder = useCallback(async () => {
    if (!id) return;
    try {
      const { data } = await getOrderDetailApi(id);
      setOrder(data.data ?? null);
      setLoadError(null);
    } catch (err) {
      setLoadError(toApiError(err).message);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const loadInitialOrder = async () => {
      try {
        const { data } = await getOrderDetailApi(id);
        if (!cancelled) {
          setOrder(data.data ?? null);
          setLoadError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(toApiError(err).message);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void loadInitialOrder();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const shouldTickCountdown =
    order?.order_status === "pending_payment" && Boolean(order.reservation_expires_at);

  useEffect(() => {
    if (!shouldTickCountdown) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [shouldTickCountdown]);

  const sortedHistory = useMemo(() => {
    const list = [...(order?.order_status_history ?? [])];
    return list.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  }, [order?.order_status_history]);

  const openCancelDialog = () => {
    setActionError(null);
    cancelDialogRef.current?.showModal();
  };

  const closeCancelDialog = () => {
    cancelDialogRef.current?.close();
  };

  const handleConfirmCancel = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!order || isCancelling) return;

    setIsCancelling(true);
    setActionError(null);
    try {
      await cancelMyOrderApi(order.id, cancelReason.trim() || undefined);
      cancelDialogRef.current?.close();
      setCancelReason("");
      setActionBanner(
        "Pesanan berhasil dibatalkan dan reservasi stok/kapasitas telah dilepas."
      );
      await fetchOrder();
    } catch (err) {
      setActionError(toApiError(err).message);
      cancelDialogRef.current?.close();
    } finally {
      setIsCancelling(false);
    }
  };

  const openAcceptDialog = (customRequestId: string) => {
    setAcceptTargetId(customRequestId);
    setActionError(null);
    acceptDialogRef.current?.showModal();
  };

  const closeAcceptDialog = () => {
    acceptDialogRef.current?.close();
    setAcceptTargetId(null);
  };

  const handleConfirmAcceptQuotation = async () => {
    if (!acceptTargetId || isAccepting) return;

    setIsAccepting(true);
    setActionError(null);
    try {
      const { data } = await acceptCustomQuotationApi(acceptTargetId);
      if (data.data) setOrder(data.data);
      else await fetchOrder();
      acceptDialogRef.current?.close();
      setAcceptTargetId(null);
      setActionBanner(
        "Penawaran harga Custom Cake disetujui. Kuota slot produksi telah dikunci selama 30 menit untuk pembayaran DP 50%."
      );
    } catch (err) {
      setActionError(toApiError(err).message);
      acceptDialogRef.current?.close();
    } finally {
      setIsAccepting(false);
    }
  };

  const openReviseDialog = (customReq: CustomRequest, currentQty: number) => {
    setReviseTargetId(customReq.id);
    setReviseDesign(customReq.design_description);
    setReviseFlavor(customReq.flavor_request);
    setReviseSize(customReq.size_request);
    setReviseQty(currentQty);
    setReviseExistingImg(customReq.reference_image_url);
    setReviseFile(null);
    setReviseNotes(order?.notes ?? "");
    setReviseError(null);
    reviseDialogRef.current?.showModal();
  };

  const closeReviseDialog = () => {
    if (isRevising) return;
    reviseDialogRef.current?.close();
    setReviseTargetId(null);
  };

  const handleReviseFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setReviseError(null);
    if (!file) {
      setReviseFile(null);
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setReviseError("Format gambar referensi harus JPG, PNG, atau WebP.");
      e.target.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setReviseError("Ukuran gambar referensi maksimal 2 MB.");
      e.target.value = "";
      return;
    }
    setReviseFile(file);
  };

  const handleSubmitRevision = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!reviseTargetId || isRevising) return;

    if (reviseDesign.trim().length < 10) {
      setReviseError("Deskripsi desain minimal 10 karakter.");
      return;
    }
    if (reviseFlavor.trim().length < 2 || !reviseSize.trim()) {
      setReviseError("Permintaan rasa dan ukuran wajib diisi.");
      return;
    }

    setIsRevising(true);
    setReviseError(null);

    try {
      let nextImageUrl = reviseExistingImg;
      if (reviseFile) {
        const uploadRes = await uploadCustomReferenceApi(reviseFile);
        nextImageUrl = uploadRes.data.data?.url ?? nextImageUrl;
      }

      const { data } = await reviseCustomCakeOrderApi(reviseTargetId, {
        design_description: reviseDesign.trim(),
        flavor_request: reviseFlavor.trim(),
        size_request: reviseSize.trim(),
        quantity: reviseQty,
        reference_image_url: nextImageUrl,
        notes: reviseNotes.trim() || undefined,
      });

      if (data.data) setOrder(data.data);
      else await fetchOrder();
      reviseDialogRef.current?.close();
      setReviseTargetId(null);
      setActionBanner(
        "Revisi Custom Cake berhasil dikirim ulang untuk ditinjau oleh Owner."
      );
    } catch (err) {
      setReviseError(toApiError(err).message);
    } finally {
      setIsRevising(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Memuat detail pesanan">
        <div className="h-36 animate-pulse rounded-2xl border border-beige bg-white" />
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="h-80 animate-pulse rounded-2xl border border-beige bg-white lg:col-span-2" />
          <div className="h-72 animate-pulse rounded-2xl border border-beige bg-white" />
        </div>
      </div>
    );
  }

  if (loadError || !order) {
    return (
      <div className="rounded-2xl border border-beige bg-white p-8 text-center shadow-xs">
        <AlertIcon className="mx-auto h-10 w-10 text-error" />
        <h1 className="mt-4 text-xl font-bold text-espresso">
          Pesanan Tidak Ditemukan
        </h1>
        <p className="mt-2 text-sm text-warm-gray-dark">
          {loadError || "Pesanan tidak ditemukan atau Anda tidak memiliki akses."}
        </p>
        <Link
          to="/orders"
          className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory hover:bg-mocha-dark"
        >
          Kembali ke Pesanan Saya
        </Link>
      </div>
    );
  }

  const statusMeta = ORDER_STATUS_META[order.order_status];
  const items = order.order_items ?? [];
  const payments = order.payments ?? [];
  const dpPaid = payments.some(
    (p) => p.payment_type === "dp" && p.payment_status === "paid"
  );
  const pendingCashDp = payments.some(
    (p) =>
      p.payment_type === "dp" &&
      p.payment_method === "cash" &&
      p.payment_status === "pending"
  );
  const finalPaid = payments.some(
    (p) => p.payment_type === "final" && p.payment_status === "paid"
  );
  const countdown =
    order.order_status === "pending_payment" && !dpPaid
      ? getRemainingReservationText(order.reservation_expires_at, nowMs)
      : null;
  const canPayRemaining =
    ["confirmed", "in_progress", "ready_for_pickup"].includes(order.order_status) &&
    dpPaid &&
    !finalPaid &&
    Number(order.remaining_amount) > 0;
  const isCancellable =
    order.order_status === "pending_payment" ||
    order.order_status === "pending_confirmation";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/orders"
          className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-mocha hover:text-mocha-dark hover:underline"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Kembali ke Pesanan Saya
        </Link>
      </div>

      {actionBanner && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-3 rounded-2xl border border-success/40 bg-success/[0.08] px-5 py-4 text-sm text-espresso"
        >
          <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-success" />
          <span>{actionBanner}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-error/40 bg-error/[0.08] px-5 py-4 text-sm text-espresso"
        >
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-error" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Header Pesanan */}
      <header className="rounded-2xl border border-beige bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-mocha">
              Ringkasan &amp; Tracking Pesanan
            </p>
            <h1 className="mt-1.5 font-mono text-2xl font-bold text-espresso sm:text-3xl">
              {order.order_number}
            </h1>
            <p className="mt-1.5 text-sm text-warm-gray-dark">
              {statusMeta.description}
            </p>
          </div>

          <span
            className={`inline-flex items-center rounded-full border px-4 py-1.5 text-xs font-semibold ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </span>
        </div>

        <dl className="mt-6 grid gap-4 border-t border-beige pt-5 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-warm-gray-dark">Jadwal Pengambilan</dt>
            <dd className="mt-1 font-semibold text-espresso">
              {formatTanggal(order.pickup_date)} · {formatJam(order.pickup_time)} WIB
            </dd>
          </div>
          <div>
            <dt className="text-xs text-warm-gray-dark">Tanggal Dibuat</dt>
            <dd className="mt-1 font-medium text-espresso">
              {formatDateTime(order.created_at)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-warm-gray-dark">Catatan Pesanan</dt>
            <dd className="mt-1 text-espresso">{order.notes || "Tidak ada catatan"}</dd>
          </div>
        </dl>

        {countdown && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/[0.09] px-4 py-3 text-sm text-espresso">
            <span>
              Batas waktu reservasi stok/slot untuk menyelesaikan pembayaran DP 50%:
            </span>
            <strong className="font-mono text-base text-warning">
              {countdown.label}
            </strong>
          </div>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        {/* Kolom Kiri: Item Pesanan, Custom Request & Timeline */}
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
            <h2 className="text-lg font-bold text-espresso">Daftar Item Kue</h2>

            <div className="mt-4 space-y-4">
              {items.map((item) => {
                const customReq = extractCustomRequest(item);
                const variantInfo = [
                  item.variant_snapshot?.variant_name,
                  item.variant_snapshot?.size,
                  item.variant_snapshot?.flavor,
                ]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-beige bg-ivory/40 p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <span className="inline-flex rounded-md bg-white px-2.5 py-0.5 text-[11px] font-semibold text-mocha ring-1 ring-beige">
                          {ORDER_TYPE_LABEL[item.order_type]}
                        </span>
                        <h3 className="mt-2 text-base font-bold text-espresso">
                          {item.product_name_snapshot}
                        </h3>
                        {variantInfo && (
                          <p className="mt-0.5 text-xs text-warm-gray-dark">
                            {variantInfo}
                          </p>
                        )}
                      </div>

                      <div className="text-right text-sm">
                        <p className="text-xs text-warm-gray-dark">
                          {item.quantity} pcs
                          {Number(item.unit_price) > 0
                            ? ` × ${formatRupiah(Number(item.unit_price))}`
                            : ""}
                        </p>
                        <p className="mt-0.5 font-bold text-espresso">
                          {Number(item.subtotal) > 0
                            ? formatRupiah(Number(item.subtotal))
                            : "Menunggu harga"}
                        </p>
                      </div>
                    </div>

                    {item.item_notes && (
                      <p className="mt-3 rounded-xl bg-white px-3 py-2 text-xs text-warm-gray-dark">
                        Catatan item: <span className="text-espresso">{item.item_notes}</span>
                      </p>
                    )}

                    {/* Detail Khusus Custom Cake */}
                    {customReq && (
                      <div className="mt-4 space-y-3 border-t border-beige pt-4 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-espresso">
                            Spesifikasi Custom Cake
                          </span>
                          <span
                            className={`rounded-full border px-3 py-0.5 font-semibold ${
                              CUSTOM_APPROVAL_META[customReq.approval_status].badgeClass
                            }`}
                          >
                            {CUSTOM_APPROVAL_META[customReq.approval_status].label}
                          </span>
                        </div>

                        <dl className="grid gap-2 sm:grid-cols-2">
                          <div>
                            <dt className="text-warm-gray-dark">Permintaan Rasa</dt>
                            <dd className="font-semibold text-espresso">
                              {customReq.flavor_request}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-warm-gray-dark">Ukuran / Tingkat</dt>
                            <dd className="font-semibold text-espresso">
                              {customReq.size_request}
                            </dd>
                          </div>
                        </dl>

                        <div>
                          <p className="text-warm-gray-dark">Deskripsi Desain</p>
                          <p className="mt-1 whitespace-pre-line rounded-xl bg-white p-3 text-espresso">
                            {customReq.design_description}
                          </p>
                        </div>

                        {customReq.reference_image_url && (
                          <div>
                            <p className="mb-1.5 text-warm-gray-dark">Referensi Gambar</p>
                            <a
                              href={customReq.reference_image_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-block overflow-hidden rounded-xl border border-beige bg-white"
                            >
                              <img
                                src={customReq.reference_image_url}
                                alt="Referensi desain Custom Cake"
                                className="h-32 w-32 object-cover"
                              />
                            </a>
                          </div>
                        )}

                        {/* Permintaan Revisi dari Owner */}
                        {customReq.approval_status === "revision" &&
                          order.order_status === "pending_confirmation" && (
                            <div className="rounded-xl border border-warning/50 bg-warning/[0.08] p-4">
                              <p className="text-xs font-semibold text-warning">
                                Owner Meminta Revisi Detail Custom Cake
                              </p>
                              <p className="mt-1 text-xs leading-relaxed text-espresso">
                                Periksa catatan revisi dari Owner pada Riwayat Status di
                                bawah, lalu perbarui spesifikasi Anda untuk ditinjau ulang.
                              </p>
                              <button
                                type="button"
                                onClick={() => openReviseDialog(customReq, item.quantity)}
                                className="mt-3 min-h-11 cursor-pointer rounded-xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory hover:bg-mocha-dark"
                              >
                                Perbarui &amp; Kirim Revisi
                              </button>
                            </div>
                          )}

                        {/* Penawaran Harga Owner */}
                        {customReq.approval_status === "approved" &&
                          customReq.proposed_price !== null && (
                            <div className="rounded-xl border border-gold bg-white p-4">
                              <p className="text-xs font-semibold uppercase tracking-wide text-mocha">
                                Penawaran Harga dari Owner
                              </p>
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                                <div>
                                  <p className="text-lg font-bold text-espresso">
                                    {formatRupiah(Number(customReq.proposed_price))}{" "}
                                    <span className="text-xs font-normal text-warm-gray-dark">
                                      / kue
                                    </span>
                                  </p>
                                  {customReq.estimated_completion_at && (
                                    <p className="mt-0.5 text-warm-gray-dark">
                                      Estimasi selesai:{" "}
                                      {formatDateTime(customReq.estimated_completion_at)}
                                    </p>
                                  )}
                                </div>

                                {order.order_status === "pending_confirmation" && (
                                  <button
                                    type="button"
                                    onClick={() => openAcceptDialog(customReq.id)}
                                    className="min-h-11 cursor-pointer rounded-xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory transition-colors hover:bg-mocha-dark"
                                  >
                                    Setujui Penawaran &amp; Lanjut DP 50%
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Riwayat / Tracking Status */}
          <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
            <h2 className="text-lg font-bold text-espresso">Riwayat Status Pesanan</h2>
            {sortedHistory.length === 0 ? (
              <p className="mt-3 text-sm text-warm-gray-dark">
                Belum ada catatan perubahan status.
              </p>
            ) : (
              <ol className="mt-4 space-y-4 border-l-2 border-beige pl-4">
                {sortedHistory.map((h) => (
                  <li key={h.id} className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-mocha"
                    />
                    <p className="text-sm font-semibold text-espresso">
                      {ORDER_STATUS_META[h.new_status]?.label ?? h.new_status}
                    </p>
                    <p className="text-xs text-warm-gray-dark">
                      {formatDateTime(h.created_at)}
                    </p>
                    {h.notes && (
                      <p className="mt-1 text-xs text-espresso">{h.notes}</p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {/* Kolom Kanan: Rincian Pembayaran & Pembatalan */}
        <aside className="space-y-5 lg:sticky lg:top-24">
          <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
            <h2 className="font-serif text-xl font-semibold text-espresso">
              Rincian Pembayaran
            </h2>

            {Number(order.total_amount) > 0 ? (
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-warm-gray-dark">Subtotal</dt>
                  <dd className="font-medium text-espresso">
                    {formatRupiah(Number(order.subtotal))}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-warm-gray-dark">Total Pesanan</dt>
                  <dd className="font-bold text-espresso">
                    {formatRupiah(Number(order.total_amount))}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-beige pt-2.5 text-base">
                  <dt className="font-bold text-mocha">DP Wajib (50%)</dt>
                  <dd className="font-bold text-mocha">
                    {formatRupiah(Number(order.dp_amount))}
                  </dd>
                </div>
                <div className="flex justify-between text-xs">
                  <dt className="text-warm-gray-dark">Sisa Pelunasan</dt>
                  <dd className="font-semibold text-espresso">
                    {formatRupiah(Number(order.remaining_amount))}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-warm-gray-dark">
                Total harga dan nominal DP 50% akan dihitung setelah Owner menetapkan
                penawaran harga Custom Cake Anda.
              </p>
            )}

            {order.order_status === "pending_payment" && !dpPaid && Number(order.dp_amount) > 0 && (
              <div className="mt-4 space-y-3 rounded-xl border border-gold/60 bg-ivory p-4 text-xs leading-relaxed text-espresso">
                {pendingCashDp ? (
                  <p>
                    Anda memilih <strong>Tunai di Toko</strong> untuk DP 50% (
                    {formatRupiah(Number(order.dp_amount))}). Silakan bayar di kasir agar
                    Cashier mengonfirmasi pesanan Anda (atau ganti ke metode Bank/VA).
                  </p>
                ) : (
                  <p>
                    Silakan selesaikan pembayaran{" "}
                    <strong>DP 50% ({formatRupiah(Number(order.dp_amount))})</strong>{" "}
                    sebelum batas reservasi berakhir.
                  </p>
                )}
                <Link
                  to={`/orders/${order.id}/payment`}
                  className="flex min-h-11 w-full items-center justify-center rounded-xl bg-mocha px-4 py-2.5 text-xs font-semibold text-ivory transition-colors hover:bg-mocha-dark"
                >
                  {pendingCashDp ? "Lihat / Ganti Metode Pembayaran" : "Bayar DP 50% Sekarang"}
                </Link>
              </div>
            )}

            {canPayRemaining && (
              <div className="mt-4 space-y-3 rounded-xl border border-gold/60 bg-ivory p-4 text-xs leading-relaxed text-espresso">
                <p>
                  Sisa pelunasan sebesar{" "}
                  <strong>{formatRupiah(Number(order.remaining_amount))}</strong> dapat
                  dibayar via simulasi Bank/VA atau tunai saat pengambilan di toko.
                </p>
                <Link
                  to={`/orders/${order.id}/payment`}
                  className="flex min-h-11 w-full items-center justify-center rounded-xl bg-mocha px-4 py-2.5 text-xs font-semibold text-ivory transition-colors hover:bg-mocha-dark"
                >
                  Lunasi Sisa Pembayaran
                </Link>
              </div>
            )}

            {payments.length > 0 && (
              <div className="mt-5 border-t border-beige pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-warm-gray-dark">
                  Catatan Pembayaran
                </h3>
                <ul className="mt-2.5 space-y-2 text-xs">
                  {payments.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-ivory/60 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold uppercase text-espresso">
                          {p.payment_type === "dp" ? "DP 50%" : "Pelunasan"} ·{" "}
                          {p.payment_method}
                        </p>
                        <p className="text-warm-gray-dark">
                          {PAYMENT_STATUS_LABEL[p.payment_status]}
                        </p>
                        {p.reference_number && (
                          <p className="truncate font-mono text-[10px] text-warm-gray-dark">
                            {p.reference_number}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 font-bold text-mocha">
                        {formatRupiah(Number(p.amount))}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {isCancellable && (
            <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs">
              <h3 className="text-sm font-bold text-espresso">Batalkan Pesanan</h3>
              <p className="mt-1 text-xs leading-relaxed text-warm-gray-dark">
                Selama pesanan belum dikonfirmasi dan diproses, Anda dapat membatalkannya
                dan stok/kuota akan dilepas kembali.
              </p>
              <button
                type="button"
                onClick={openCancelDialog}
                className="mt-4 min-h-11 w-full cursor-pointer rounded-xl border border-error/50 px-4 py-2 text-xs font-semibold text-error transition-colors hover:bg-error/10"
              >
                Batalkan Pesanan Ini
              </button>
            </div>
          )}
        </aside>
      </div>

      {/* Modal Konfirmasi Pembatalan Pesanan */}
      <dialog
        ref={cancelDialogRef}
        aria-labelledby="cancel-order-title"
        className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-beige bg-white p-6 text-espresso shadow-xl"
      >
        <h2 id="cancel-order-title" className="font-serif text-xl font-semibold">
          Batalkan Pesanan {order.order_number}?
        </h2>
        <p className="mt-2 text-sm text-warm-gray-dark">
          Reservasi stok atau kuota slot produksi akan langsung dilepas dan pesanan tidak
          dapat diaktifkan kembali.
        </p>

        <form onSubmit={handleConfirmCancel} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="cancel-reason"
              className="mb-1.5 block text-xs font-semibold text-espresso"
            >
              Alasan Pembatalan (Opsional)
            </label>
            <textarea
              id="cancel-reason"
              rows={3}
              maxLength={300}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Contoh: Jadwal acara berubah..."
              className="w-full rounded-xl border border-beige bg-ivory/40 p-3 text-sm text-espresso placeholder:text-warm-gray"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2.5">
            <button
              type="button"
              autoFocus
              onClick={closeCancelDialog}
              className="min-h-11 cursor-pointer rounded-xl border border-beige px-4 py-2 text-xs font-semibold text-espresso hover:bg-ivory"
            >
              Kembali
            </button>
            <button
              type="submit"
              disabled={isCancelling}
              className="min-h-11 cursor-pointer rounded-xl bg-error px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {isCancelling ? "Membatalkan..." : "Ya, Batalkan Pesanan"}
            </button>
          </div>
        </form>
      </dialog>

      {/* Modal Konfirmasi Persetujuan Penawaran Custom Cake */}
      <dialog
        ref={acceptDialogRef}
        aria-labelledby="accept-quote-title"
        className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-beige bg-white p-6 text-espresso shadow-xl"
      >
        <h2 id="accept-quote-title" className="font-serif text-xl font-semibold">
          Setujui Penawaran Custom Cake?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-warm-gray-dark">
          Dengan menyetujui penawaran harga ini, slot produksi Anda akan dikunci dan
          status pesanan berubah menjadi <strong>Menunggu Pembayaran DP 50%</strong> dengan
          batas waktu 30 menit.
        </p>

        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <button
            type="button"
            autoFocus
            onClick={closeAcceptDialog}
            className="min-h-11 cursor-pointer rounded-xl border border-beige px-4 py-2 text-xs font-semibold text-espresso hover:bg-ivory"
          >
            Tinjau Lagi
          </button>
          <button
            type="button"
            disabled={isAccepting}
            onClick={handleConfirmAcceptQuotation}
            className="min-h-11 cursor-pointer rounded-xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory hover:bg-mocha-dark disabled:opacity-60"
          >
            {isAccepting ? "Memproses..." : "Setujui & Lanjut ke DP"}
          </button>
        </div>
      </dialog>

      {/* Modal Revisi Custom Cake Customer */}
      <dialog
        ref={reviseDialogRef}
        aria-labelledby="revise-custom-title"
        onCancel={(e) => {
          if (isRevising) e.preventDefault();
          else closeReviseDialog();
        }}
        className="m-auto max-h-[90dvh] w-[min(94vw,34rem)] overflow-y-auto rounded-2xl border border-beige bg-white p-6 text-espresso shadow-xl"
      >
        <h2 id="revise-custom-title" className="font-serif text-xl font-semibold">
          Revisi Pengajuan Custom Cake
        </h2>
        <p className="mt-1 text-xs text-warm-gray-dark">
          Perbarui spesifikasi kue sesuai catatan dari Owner, lalu kirim ulang untuk ditinjau.
        </p>

        <form onSubmit={handleSubmitRevision} className="mt-4 space-y-4">
          {reviseError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-error/40 bg-error/[0.08] px-3.5 py-2.5 text-xs text-espresso"
            >
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-error" />
              <span>{reviseError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="revise-design"
              className="mb-1 block text-xs font-semibold text-espresso"
            >
              Deskripsi Desain <span className="text-error">*</span>
            </label>
            <textarea
              id="revise-design"
              rows={4}
              required
              minLength={10}
              maxLength={2000}
              value={reviseDesign}
              onChange={(e) => setReviseDesign(e.target.value)}
              className="w-full rounded-xl border border-beige bg-ivory/40 p-3 text-sm text-espresso"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="revise-flavor"
                className="mb-1 block text-xs font-semibold text-espresso"
              >
                Permintaan Rasa <span className="text-error">*</span>
              </label>
              <input
                id="revise-flavor"
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={reviseFlavor}
                onChange={(e) => setReviseFlavor(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3 text-sm text-espresso"
              />
            </div>

            <div>
              <label
                htmlFor="revise-size"
                className="mb-1 block text-xs font-semibold text-espresso"
              >
                Ukuran / Tingkat <span className="text-error">*</span>
              </label>
              <input
                id="revise-size"
                type="text"
                required
                maxLength={80}
                value={reviseSize}
                onChange={(e) => setReviseSize(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3 text-sm text-espresso"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="revise-qty"
                className="mb-1 block text-xs font-semibold text-espresso"
              >
                Jumlah Kue
              </label>
              <input
                id="revise-qty"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={reviseQty}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "");
                  setReviseQty(digits ? Math.max(1, Number(digits)) : 1);
                }}
                className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3 text-sm text-espresso"
              />
            </div>

            <div>
              <label
                htmlFor="revise-ref-img"
                className="mb-1 block text-xs font-semibold text-espresso"
              >
                Ganti Gambar Referensi (Opsional)
              </label>
              <input
                id="revise-ref-img"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleReviseFileChange}
                className="block w-full min-w-0 max-w-full overflow-hidden text-ellipsis cursor-pointer rounded-xl border border-dashed border-gold bg-ivory/40 p-2 text-xs text-espresso"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="revise-notes"
              className="mb-1 block text-xs font-semibold text-espresso"
            >
              Catatan Tambahan (Opsional)
            </label>
            <textarea
              id="revise-notes"
              rows={2}
              maxLength={500}
              value={reviseNotes}
              onChange={(e) => setReviseNotes(e.target.value)}
              className="w-full rounded-xl border border-beige bg-ivory/40 p-3 text-sm text-espresso"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={isRevising}
              onClick={closeReviseDialog}
              className="min-h-11 cursor-pointer rounded-xl border border-beige px-4 py-2 text-xs font-semibold text-espresso hover:bg-ivory disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isRevising}
              className="min-h-11 cursor-pointer rounded-xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory hover:bg-mocha-dark disabled:opacity-50"
            >
              {isRevising ? "Mengirim Revisi..." : "Kirim Ulang ke Owner"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
