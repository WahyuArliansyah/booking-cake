// =============================================================
// HALAMAN PEMBAYARAN CUSTOMER (DP 50% & PELUNASAN)
// Sesuai PRD §7.1–7.5, §10.1, & §15 No. 7–8
// =============================================================

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { toApiError } from "../../api/api-client";
import {
  getOrderPaymentSummaryApi,
  initiateDpPaymentApi,
  initiateFinalPaymentApi,
  simulatePaymentResultApi,
} from "../../api/payment-api";
import { AlertIcon, ArrowLeftIcon, CheckCircleIcon } from "../../components/Icons";
import type { OrderPaymentData, PaymentMethod } from "../../types/payment";
import {
  formatDateTime,
  getRemainingReservationText,
  ORDER_STATUS_META,
  PAYMENT_STATUS_LABEL,
} from "../../utils/order-helpers";
import { formatRupiah } from "../../utils/product-helpers";

const METHOD_OPTIONS: Array<{
  value: PaymentMethod;
  title: string;
  badge: string;
  description: string;
}> = [
    {
      value: "bank",
      title: "Transfer Bank BCA",
      badge: "Simulasi",
      description:
        "Menampilkan nomor rekening BCA dummy dan instruksi transfer simulasi (bukan transaksi perbankan nyata).",
    },
    {
      value: "va",
      title: "Virtual Account",
      badge: "Simulasi",
      description:
        "Menghasilkan nomor Virtual Account dummy khusus pesanan ini untuk simulasi verifikasi instan.",
    },
    {
      value: "cash",
      title: "Tunai di Toko",
      badge: "Konfirmasi Kasir",
      description:
        "Catat pilihan pembayaran tunai dan bayar langsung di kasir toko. Pembayaran baru sah setelah dikonfirmasi Cashier.",
    },
  ];

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  bank: "Transfer Bank BCA (Simulasi)",
  va: "Virtual Account (Simulasi)",
  cash: "Tunai di Toko",
};

export default function PaymentPage() {
  const { id } = useParams<{ id: string }>();

  const [paymentData, setPaymentData] = useState<OrderPaymentData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>("va");
  const [isInitiating, setIsInitiating] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const refreshPaymentData = useCallback(async () => {
    if (!id) return;
    const { data } = await getOrderPaymentSummaryApi(id);
    const loaded = data.data ?? null;
    setPaymentData(loaded);
    if (loaded?.active_pending_payment) {
      const m = loaded.active_pending_payment.payment_method;
      if (m === "bank" || m === "va" || m === "cash") {
        setSelectedMethod(m);
      }
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    const loadInitial = async () => {
      try {
        const { data } = await getOrderPaymentSummaryApi(id);
        if (cancelled) return;
        const loaded = data.data ?? null;
        setPaymentData(loaded);
        setLoadError(null);
        if (loaded?.active_pending_payment) {
          const m = loaded.active_pending_payment.payment_method;
          if (m === "bank" || m === "va" || m === "cash") {
            setSelectedMethod(m);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(toApiError(err).message);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const shouldTickCountdown =
    paymentData?.order_status === "pending_payment" &&
    Boolean(paymentData.reservation_expires_at);

  useEffect(() => {
    if (!shouldTickCountdown) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [shouldTickCountdown]);

  const payableStage = useMemo<"dp" | "final" | null>(() => {
    if (!paymentData) return null;
    const { order_status, summary } = paymentData;

    if (
      order_status === "pending_payment" &&
      !summary.dp_paid &&
      summary.dp_amount > 0
    ) {
      return "dp";
    }

    if (
      ["confirmed", "in_progress", "ready_for_pickup"].includes(order_status) &&
      summary.dp_paid &&
      !summary.final_paid &&
      summary.remaining_amount > 0
    ) {
      return "final";
    }

    return null;
  }, [paymentData]);

  const handleCopyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedCode(value);
      window.setTimeout(() => {
        setCopiedCode((curr) => (curr === value ? null : curr));
      }, 2000);
    } catch {
      // Abaikan jika browser membatasi clipboard API
    }
  };

  const handleInitiatePayment = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!id || !payableStage || isInitiating) return;

    setIsInitiating(true);
    setActionError(null);
    setStatusMessage(null);

    try {
      const response =
        payableStage === "dp"
          ? await initiateDpPaymentApi(id, selectedMethod)
          : await initiateFinalPaymentApi(id, selectedMethod);

      setStatusMessage(response.data.message ?? "Instruksi pembayaran siap.");
      await refreshPaymentData();
    } catch (err) {
      setActionError(toApiError(err).message);
      try {
        await refreshPaymentData();
      } catch {
        // Biarkan pesan error utama tetap terlihat
      }
    } finally {
      setIsInitiating(false);
    }
  };

  const handleSimulateOutcome = async (
    paymentId: string,
    outcome: "paid" | "failed"
  ) => {
    if (isSimulating) return;

    setIsSimulating(true);
    setActionError(null);
    setStatusMessage(null);

    try {
      const { data } = await simulatePaymentResultApi(paymentId, outcome);
      setStatusMessage(
        data.message ??
        (outcome === "paid"
          ? "Simulasi pembayaran berhasil dicatat."
          : "Simulasi pembayaran gagal dicatat.")
      );
      await refreshPaymentData();
    } catch (err) {
      setActionError(toApiError(err).message);
      try {
        await refreshPaymentData();
      } catch {
        // Biarkan pesan error utama tetap terlihat
      }
    } finally {
      setIsSimulating(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Memuat halaman pembayaran">
        <div className="h-32 animate-pulse rounded-2xl border border-beige bg-white" />
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="h-96 animate-pulse rounded-2xl border border-beige bg-white lg:col-span-2" />
          <div className="h-72 animate-pulse rounded-2xl border border-beige bg-white" />
        </div>
      </div>
    );
  }

  if (loadError || !paymentData) {
    return (
      <div className="rounded-2xl border border-beige bg-white p-8 text-center shadow-xs">
        <AlertIcon className="mx-auto h-10 w-10 text-error" />
        <h1 className="mt-4 text-xl font-bold text-espresso">
          Data Pembayaran Tidak Tersedia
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

  const { summary, active_pending_payment, instructions, payments } = paymentData;
  const orderMeta = ORDER_STATUS_META[paymentData.order_status];
  const countdown =
    paymentData.order_status === "pending_payment"
      ? getRemainingReservationText(paymentData.reservation_expires_at, nowMs)
      : null;

  const targetAmount =
    payableStage === "final" ? summary.remaining_amount : summary.dp_amount;
  const codeToCopy = instructions?.va_number ?? instructions?.account_number ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/orders/${paymentData.order_id}`}
          className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-mocha hover:text-mocha-dark hover:underline"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Kembali ke Detail Pesanan
        </Link>
      </div>

      {/* Header */}
      <header className="rounded-2xl border border-beige bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-mocha">
              {payableStage === "final"
                ? "Pelunasan Sisa 50%"
                : "Pembayaran Uang Muka (DP 50%)"}
            </p>
            <h1 className="mt-1.5 font-mono text-2xl font-bold text-espresso sm:text-3xl">
              {paymentData.order_number}
            </h1>
            <p className="mt-1.5 text-sm text-warm-gray-dark">
              {orderMeta.description}
            </p>
          </div>

          <span
            className={`inline-flex items-center rounded-full border px-4 py-1.5 text-xs font-semibold ${orderMeta.badgeClass}`}
          >
            {orderMeta.label}
          </span>
        </div>

        {countdown && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/[0.09] px-4 py-3 text-sm text-espresso">
            <span>Batas waktu reservasi DP 50%:</span>
            <strong className="font-mono text-base text-warning">
              {countdown.label}
            </strong>
          </div>
        )}
      </header>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-3 rounded-2xl border border-success/40 bg-success/[0.08] px-5 py-4 text-sm text-espresso"
        >
          <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-success" />
          <div className="flex-1">
            <p>{statusMessage}</p>
            {!payableStage && (
              <Link
                to={`/orders/${paymentData.order_id}`}
                className="mt-2 inline-flex font-semibold text-mocha underline"
              >
                Lihat Ringkasan &amp; Tracking Pesanan
              </Link>
            )}
          </div>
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

      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        {/* Kolom Kiri: Pilihan Metode & Instruksi Simulasi */}
        <div className="space-y-6 lg:col-span-2">
          {!payableStage ? (
            <section className="rounded-2xl border border-beige bg-white p-6 shadow-xs sm:p-8">
              <h2 className="font-serif text-xl font-semibold text-espresso">
                {summary.final_paid || summary.aggregate_payment_status === "paid"
                  ? "Pembayaran Sudah Lunas"
                  : paymentData.order_status === "pending_confirmation" && summary.dp_paid
                    ? "DP 50% Sudah Terbayar"
                    : "Belum Ada Tagihan Aktif Saat Ini"}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-warm-gray-dark">
                {summary.final_paid || summary.aggregate_payment_status === "paid"
                  ? "Seluruh kewajiban pembayaran (DP 50% dan pelunasan) untuk pesanan ini telah tercatat lunas."
                  : paymentData.order_status === "pending_confirmation" && summary.dp_paid
                    ? "Pembayaran DP 50% Anda sudah kami terima dan sedang menunggu konfirmasi dari toko. Pelunasan sisa 50% dapat dilakukan setelah pesanan dikonfirmasi."
                    : paymentData.order_status === "pending_confirmation"
                      ? "Untuk pengajuan Custom Cake, pembayaran DP 50% baru dibuka setelah Owner menetapkan penawaran harga dan Anda menyetujuinya."
                      : paymentData.order_status === "cancelled"
                        ? "Pesanan ini berstatus dibatalkan sehingga tidak dapat dibayar."
                        : "Saat ini tidak ada tagihan DP atau pelunasan yang perlu diselesaikan."}
              </p>
              <Link
                to={`/orders/${paymentData.order_id}`}
                className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-mocha px-5 py-2.5 text-xs font-semibold text-ivory transition-colors hover:bg-mocha-dark"
              >
                Kembali ke Detail Pesanan
              </Link>
            </section>
          ) : (
            <>
              {/* Pilih Metode Pembayaran */}
              <form
                onSubmit={handleInitiatePayment}
                className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6"
              >
                <div className="border-b border-beige pb-4">
                  <h2 className="text-lg font-bold text-espresso">
                    1. Pilih Metode{" "}
                    {payableStage === "dp" ? "Pembayaran DP 50%" : "Pelunasan Sisa 50%"}
                  </h2>
                  <p className="mt-1 text-xs text-warm-gray-dark">
                    Nominal tagihan:{" "}
                    <strong className="text-mocha">
                      {formatRupiah(targetAmount)}
                    </strong>
                    . Pembayaran Bank dan VA menggunakan data dummy simulasi (PRD §7.2).
                  </p>
                </div>

                <fieldset className="mt-4 space-y-3">
                  <legend className="sr-only">Metode pembayaran yang tersedia</legend>

                  {METHOD_OPTIONS.map((opt) => {
                    const checked = selectedMethod === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`flex min-h-14 cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 transition-colors ${checked
                          ? "border-mocha bg-ivory/80"
                          : "border-beige bg-white hover:border-gold"
                          }`}
                      >
                        <input
                          type="radio"
                          name="payment_method"
                          value={opt.value}
                          checked={checked}
                          onChange={() => setSelectedMethod(opt.value)}
                          className="mt-1 h-4 w-4 accent-mocha"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-espresso">
                              {opt.title}
                            </span>
                            <span className="rounded-full border border-gold/60 bg-ivory px-2.5 py-0.5 text-[11px] font-semibold text-mocha">
                              {opt.badge}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-warm-gray-dark">
                            {opt.description}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </fieldset>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-beige pt-4">
                  <p className="text-xs text-warm-gray-dark">
                    {active_pending_payment
                      ? "Anda dapat mengganti metode pembayaran sebelum transaksi selesai."
                      : "Klik tombol di samping untuk menampilkan instruksi pembayaran."}
                  </p>
                  <button
                    type="submit"
                    disabled={isInitiating || Boolean(countdown?.expired)}
                    className="min-h-12 cursor-pointer rounded-xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-sm transition-colors hover:bg-mocha-dark disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isInitiating
                      ? "Menyiapkan Instruksi..."
                      : active_pending_payment
                        ? "Gunakan / Perbarui Metode Ini"
                        : `Lanjut Bayar ${formatRupiah(targetAmount)}`}
                  </button>
                </div>
              </form>

              {/* Instruksi Aktif & Tombol Simulasi */}
              {active_pending_payment && instructions && (
                <section
                  aria-labelledby="payment-instruction-heading"
                  className="rounded-2xl border-2 border-gold/70 bg-white p-5 shadow-xs sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-beige pb-4">
                    <div>
                      <span className="inline-flex rounded-full bg-warning/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide text-warning">
                        {instructions.is_simulation
                          ? "Simulasi Pembayaran (Data Dummy)"
                          : "Menunggu Pembayaran di Kasir"}
                      </span>
                      <h2
                        id="payment-instruction-heading"
                        className="mt-2 font-serif text-xl font-semibold text-espresso"
                      >
                        {instructions.label}
                      </h2>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-xs text-warm-gray-dark">Nominal Tagihan</p>
                      <p className="text-xl font-bold text-mocha">
                        {formatRupiah(instructions.amount)}
                      </p>
                    </div>
                  </div>

                  {/* Detail Nomor Rekening / VA Dummy + Ref */}
                  <dl className="mt-4 grid gap-3 rounded-xl border border-beige bg-ivory/60 p-4 text-xs sm:grid-cols-2">
                    {instructions.account_number && (
                      <div>
                        <dt className="text-warm-gray-dark">
                          Nomor Rekening ({instructions.bank_name})
                        </dt>
                        <dd className="mt-1 flex items-center gap-2 font-mono text-base font-bold text-espresso">
                          <span>{instructions.account_number}</span>
                          {codeToCopy && (
                            <button
                              type="button"
                              onClick={() => void handleCopyText(codeToCopy)}
                              className="cursor-pointer rounded-lg border border-mocha/40 bg-white px-2.5 py-1 font-sans text-[11px] font-semibold text-mocha hover:bg-ivory"
                            >
                              {copiedCode === codeToCopy ? "Tersalin" : "Salin"}
                            </button>
                          )}
                        </dd>
                        {instructions.account_holder && (
                          <p className="mt-0.5 text-warm-gray-dark">
                            a.n. {instructions.account_holder}
                          </p>
                        )}
                      </div>
                    )}

                    {instructions.va_number && (
                      <div>
                        <dt className="text-warm-gray-dark">
                          {instructions.channel_name}
                        </dt>
                        <dd className="mt-1 flex items-center gap-2 font-mono text-base font-bold text-espresso">
                          <span>{instructions.va_number}</span>
                          {codeToCopy && (
                            <button
                              type="button"
                              onClick={() => void handleCopyText(codeToCopy)}
                              className="cursor-pointer rounded-lg border border-mocha/40 bg-white px-2.5 py-1 font-sans text-[11px] font-semibold text-mocha hover:bg-ivory"
                            >
                              {copiedCode === codeToCopy ? "Tersalin" : "Salin"}
                            </button>
                          )}
                        </dd>
                      </div>
                    )}

                    <div>
                      <dt className="text-warm-gray-dark">Referensi Transaksi</dt>
                      <dd className="mt-1 font-mono text-sm font-semibold text-espresso">
                        {instructions.reference_number ?? "-"}
                      </dd>
                    </div>
                  </dl>

                  {/* Langkah Instruksi */}
                  <ol className="mt-4 space-y-2 text-xs text-warm-gray-dark">
                    {instructions.steps.map((step, i) => (
                      <li key={step} className="flex gap-2">
                        <span className="font-bold text-mocha">{i + 1}.</span>
                        <span className="leading-relaxed text-espresso">{step}</span>
                      </li>
                    ))}
                  </ol>

                  {/* Tombol Aksi Simulasi (khusus Bank & VA) */}
                  {active_pending_payment.payment_method !== "cash" ? (
                    <div className="mt-6 flex flex-col gap-3 border-t border-beige pt-5 sm:flex-row sm:items-center sm:justify-between">
                      <button
                        type="button"
                        disabled={isSimulating || Boolean(countdown?.expired)}
                        onClick={() =>
                          void handleSimulateOutcome(active_pending_payment.id, "failed")
                        }
                        className="min-h-11 cursor-pointer rounded-xl border border-error/50 px-4 py-2 text-xs font-semibold text-error transition-colors hover:bg-error/10 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Batalkan Pembayran
                      </button>

                      <button
                        type="button"
                        disabled={isSimulating || Boolean(countdown?.expired)}
                        onClick={() =>
                          void handleSimulateOutcome(active_pending_payment.id, "paid")
                        }
                        className="min-h-12 cursor-pointer rounded-xl bg-success px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isSimulating
                          ? "Memproses..."
                          : "Lanjutkan Pembayaran"}
                      </button>
                    </div>
                  ) : (
                    <div className="mt-5 rounded-xl border border-info/40 bg-info/[0.08] p-4 text-xs leading-relaxed text-espresso">
                      Pilihan pembayaran tunai sudah dicatat dengan referensi{" "}
                      <strong className="font-mono">
                        {active_pending_payment.reference_number}
                      </strong>
                      . Silakan lakukan pembayaran langsung di kasir toko agar Cashier
                      dapat mengonfirmasi pesanan Anda.
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>

        {/* Kolom Kanan: Ringkasan Nominal & Riwayat Transaksi */}
        <aside className="space-y-5 lg:sticky lg:top-24">
          <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
            <h2 className="font-serif text-xl font-semibold text-espresso">
              Ringkasan Tagihan
            </h2>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-warm-gray-dark">Total Pesanan</dt>
                <dd className="font-bold text-espresso">
                  {formatRupiah(summary.total_amount)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-warm-gray-dark">DP Wajib (50%)</dt>
                <dd className="font-semibold text-mocha">
                  {formatRupiah(summary.dp_amount)}{" "}
                  {summary.dp_paid && (
                    <span className="ml-1 text-xs text-success">(Lunas)</span>
                  )}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-warm-gray-dark">Sisa Pelunasan</dt>
                <dd className="font-semibold text-espresso">
                  {formatRupiah(summary.remaining_amount)}{" "}
                  {summary.final_paid && (
                    <span className="ml-1 text-xs text-success">(Lunas)</span>
                  )}
                </dd>
              </div>
              <div className="flex justify-between border-t border-beige pt-2.5">
                <dt className="font-semibold text-espresso">Sudah Dibayar</dt>
                <dd className="font-bold text-success">
                  {formatRupiah(summary.total_paid)}
                </dd>
              </div>
              <div className="flex justify-between text-xs">
                <dt className="text-warm-gray-dark">Sisa Kewajiban</dt>
                <dd className="font-semibold text-espresso">
                  {formatRupiah(summary.outstanding_amount)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
            <h2 className="text-sm font-bold text-espresso">
              Riwayat Transaksi Pembayaran
            </h2>
            {payments.length === 0 ? (
              <p className="mt-2 text-xs text-warm-gray-dark">
                Belum ada transaksi pembayaran tercatat untuk pesanan ini.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5 text-xs">
                {payments.map((p) => (
                  <li
                    key={p.id}
                    className="rounded-xl border border-beige/70 bg-ivory/50 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-espresso">
                        {p.payment_type === "dp" ? "DP 50%" : "Pelunasan"} ·{" "}
                        {PAYMENT_METHOD_LABEL[p.payment_method] ?? p.payment_method}
                      </span>
                      <span className="font-bold text-mocha">
                        {formatRupiah(Number(p.amount))}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-warm-gray-dark">
                      <span className="font-mono text-[11px]">
                        {p.reference_number ?? "-"}
                      </span>
                      <span
                        className={`font-semibold ${p.payment_status === "paid"
                          ? "text-success"
                          : p.payment_status === "failed"
                            ? "text-error"
                            : "text-warning"
                          }`}
                      >
                        {PAYMENT_STATUS_LABEL[p.payment_status]}
                      </span>
                    </div>
                    {p.paid_at && (
                      <p className="mt-1 text-[11px] text-warm-gray-dark">
                        Dibayar: {formatDateTime(p.paid_at)}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
