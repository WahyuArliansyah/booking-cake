// =============================================================
// FORM PENGAJUAN CUSTOM CAKE CUSTOMER — PRD §6.3 & §10.1
// =============================================================

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toApiError } from "../../api/api-client";
import {
  createCustomCakeOrderApi,
  uploadCustomReferenceApi,
} from "../../api/order-api";
import { getAvailableSlotsApi } from "../../api/production-slot-api";
import { AlertIcon, ArrowLeftIcon, CheckCircleIcon } from "../../components/Icons";
import type { ProductionSlot } from "../../types/production-slot";
import { formatJam, formatTanggal } from "../../utils/order-helpers";

const MAX_IMAGE_SIZE = 2 * 1024 * 1024; // 2 MB sesuai backend upload.middleware
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function CustomCakePage() {
  const navigate = useNavigate();
  const errorBannerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const todayStr = useMemo(() => getTodayDateString(), []);

  const [slots, setSlots] = useState<ProductionSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(true);

  const [designDescription, setDesignDescription] = useState("");
  const [flavorRequest, setFlavorRequest] = useState("");
  const [sizeRequest, setSizeRequest] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");

  const [scheduleMode, setScheduleMode] = useState<"slot" | "manual">("manual");
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [pickupDate, setPickupDate] = useState(todayStr);
  const [pickupTime, setPickupTime] = useState("11:00");

  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadSlots = async () => {
      try {
        const { data } = await getAvailableSlotsApi({ from: todayStr });
        if (cancelled) return;
        const available = (data.data ?? []).filter((s) => s.remaining_capacity > 0);
        setSlots(available);
        if (available.length > 0) {
          setSelectedSlotId(available[0].id);
          setScheduleMode("slot");
        }
      } catch {
        // Fallback manual date/time tetap bisa dipakai jika gagal memuat slot
      } finally {
        if (!cancelled) setLoadingSlots(false);
      }
    };
    void loadSlots();
    return () => {
      cancelled = true;
    };
  }, [todayStr]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setFileError(null);
    setSubmitError(null);

    if (!file) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setReferenceFile(null);
      setPreviewUrl(null);
      return;
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      setFileError("Format gambar referensi harus JPG, PNG, atau WebP.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setFileError("Ukuran gambar referensi maksimal 2 MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setReferenceFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleClearFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setReferenceFile(null);
    setPreviewUrl(null);
    setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const focusErrorBanner = () => {
    requestAnimationFrame(() => {
      errorBannerRef.current?.focus();
    });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedDesc = designDescription.trim();
    const trimmedFlavor = flavorRequest.trim();
    const trimmedSize = sizeRequest.trim();

    if (trimmedDesc.length < 10) {
      setSubmitError("Deskripsi desain minimal 10 karakter agar tim kami memahami konsep kue Anda.");
      focusErrorBanner();
      return;
    }
    if (trimmedFlavor.length < 2) {
      setSubmitError("Permintaan rasa kue wajib diisi (minimal 2 karakter).");
      focusErrorBanner();
      return;
    }
    if (!trimmedSize) {
      setSubmitError("Ukuran atau jumlah tingkat kue wajib diisi.");
      focusErrorBanner();
      return;
    }

    if (scheduleMode === "slot" && !selectedSlotId) {
      setSubmitError("Pilih slot produksi atau ubah ke pengaturan tanggal manual.");
      focusErrorBanner();
      return;
    }
    if (scheduleMode === "manual") {
      if (!pickupDate || pickupDate < todayStr) {
        setSubmitError("Tanggal pengambilan tidak boleh di masa lalu.");
        focusErrorBanner();
        return;
      }
      if (!pickupTime) {
        setSubmitError("Jam pengambilan wajib diisi.");
        focusErrorBanner();
        return;
      }
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      let uploadedReferenceUrl: string | null = null;
      if (referenceFile) {
        const uploadRes = await uploadCustomReferenceApi(referenceFile);
        uploadedReferenceUrl = uploadRes.data.data?.url ?? null;
      }

      const { data } = await createCustomCakeOrderApi({
        design_description: trimmedDesc,
        flavor_request: trimmedFlavor,
        size_request: trimmedSize,
        quantity,
        reference_image_url: uploadedReferenceUrl,
        ...(scheduleMode === "slot"
          ? { production_slot_id: selectedSlotId }
          : { pickup_date: pickupDate, pickup_time: pickupTime }),
        notes: notes.trim() || undefined,
      });

      const created = data.data;
      if (created) {
        navigate(`/orders/${created.id}`, {
          replace: true,
          state: { justCreatedCustom: true },
        });
      } else {
        navigate("/orders", { replace: true });
      }
    } catch (err) {
      setSubmitError(toApiError(err).message);
      focusErrorBanner();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/catalog"
          className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-mocha hover:text-mocha-dark hover:underline"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Lihat Katalog Reguler
        </Link>
        <Link
          to="/orders"
          className="inline-flex min-h-10 items-center rounded-xl border border-beige bg-white px-4 py-2 text-xs font-semibold text-espresso hover:bg-ivory"
        >
          Lihat Pesanan Saya
        </Link>
      </div>

      <header className="rounded-2xl border border-beige bg-white p-6 shadow-xs sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-mocha">
          Layanan Bespoke Patisserie
        </p>
        <h1 className="mt-2 font-serif text-2xl font-medium tracking-tight text-espresso sm:text-3xl">
          Pengajuan Custom Cake
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-warm-gray-dark">
          Wujudkan desain kue spesial untuk ulang tahun, pernikahan, atau acara
          istimewa Anda. Tim kami akan meninjau spesifikasi dan mengirimkan
          penawaran harga sebelum pembayaran DP 50% dibuka.
        </p>
      </header>

      {submitError && (
        <div
          ref={errorBannerRef}
          tabIndex={-1}
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-3 rounded-2xl border border-error/40 bg-error/[0.08] px-5 py-4 text-sm text-espresso"
        >
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-error" />
          <div>
            <p className="font-semibold text-error">Pengajuan belum dapat dikirim</p>
            <p className="mt-0.5">{submitError}</p>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        aria-labelledby="custom-cake-form-heading"
        className="grid gap-6 lg:grid-cols-3 lg:items-start"
      >
        <h2 id="custom-cake-form-heading" className="sr-only">
          Formulir Spesifikasi Custom Cake
        </h2>

        <div className="min-w-0 space-y-6 lg:col-span-2">
          {/* Detail Desain, Rasa & Ukuran */}
          <section className="min-w-0 rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
            <h3 className="text-lg font-bold text-espresso">
              1. Spesifikasi Desain &amp; Rasa
            </h3>

            <div className="mt-4 space-y-5">
              <div>
                <label
                  htmlFor="design-description"
                  className="mb-1.5 block text-xs font-semibold text-espresso"
                >
                  Deskripsi Desain Kue <span className="text-error">*</span>
                </label>
                <p id="design-hint" className="mb-2 text-xs text-warm-gray-dark">
                  Jelaskan tema warna, dekorasi bunga/cokelat, tulisan pada kue, dan
                  nuansa yang diinginkan (minimal 10 karakter).
                </p>
                <textarea
                  id="design-description"
                  name="design_description"
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={4}
                  aria-describedby="design-hint"
                  value={designDescription}
                  onChange={(e) => setDesignDescription(e.target.value)}
                  placeholder="Contoh: Kue ulang tahun 2 tingkat nuansa ivory dan gold, tekstur buttercream halus, hiasan bunga kering edible, tulisan 'Happy 25th Birthday Clara'..."
                  className="w-full rounded-xl border border-beige bg-ivory/30 p-3.5 text-base text-espresso placeholder:text-warm-gray sm:text-sm"
                />
                <p className="mt-1 text-right text-[11px] text-warm-gray-dark">
                  {designDescription.trim().length} / 2000 karakter
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="flavor-request"
                    className="mb-1.5 block text-xs font-semibold text-espresso"
                  >
                    Permintaan Rasa <span className="text-error">*</span>
                  </label>
                  <input
                    id="flavor-request"
                    name="flavor_request"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={flavorRequest}
                    onChange={(e) => setFlavorRequest(e.target.value)}
                    placeholder="Contoh: Belgian Dark Choco Hazelnut"
                    className="min-h-12 w-full rounded-xl border border-beige bg-ivory/30 px-3.5 text-base text-espresso placeholder:text-warm-gray sm:text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="size-request"
                    className="mb-1.5 block text-xs font-semibold text-espresso"
                  >
                    Ukuran / Tingkat Kue <span className="text-error">*</span>
                  </label>
                  <input
                    id="size-request"
                    name="size_request"
                    type="text"
                    required
                    maxLength={80}
                    value={sizeRequest}
                    onChange={(e) => setSizeRequest(e.target.value)}
                    placeholder="Contoh: Diameter 20 cm (15–20 porsi)"
                    className="min-h-12 w-full rounded-xl border border-beige bg-ivory/30 px-3.5 text-base text-espresso placeholder:text-warm-gray sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="custom-quantity"
                  className="mb-1.5 block text-xs font-semibold text-espresso"
                >
                  Jumlah Kue
                </label>
                <div className="inline-flex items-center rounded-xl border border-beige bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    aria-label="Kurangi jumlah custom cake"
                    className="grid h-12 w-12 cursor-pointer place-items-center text-base font-bold text-espresso hover:bg-ivory disabled:opacity-40"
                  >
                    −
                  </button>
                  <input
                    id="custom-quantity"
                    name="quantity"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={quantity}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "");
                      setQuantity(digits ? Math.max(1, Number(digits)) : 1);
                    }}
                    className="h-12 w-14 border-x border-beige bg-transparent text-center text-sm font-bold text-espresso outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    aria-label="Tambah jumlah custom cake"
                    className="grid h-12 w-12 cursor-pointer place-items-center text-base font-bold text-espresso hover:bg-ivory"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Upload Referensi Gambar */}
              <div className="min-w-0">
                <label
                  htmlFor="custom-ref-image"
                  className="mb-1.5 block text-xs font-semibold text-espresso"
                >
                  Referensi Gambar Desain (Opsional)
                </label>
                <p id="ref-hint" className="mb-2 text-xs text-warm-gray-dark">
                  Format JPG, PNG, atau WebP dengan ukuran maksimal 2 MB.
                </p>
                <input
                  ref={fileInputRef}
                  id="custom-ref-image"
                  name="reference_image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-describedby="ref-hint"
                  onChange={handleFileChange}
                  className="block w-full min-w-0 max-w-full overflow-hidden text-ellipsis cursor-pointer rounded-xl border border-dashed border-gold bg-ivory/40 p-3 text-xs text-espresso file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-mocha file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-ivory hover:file:bg-mocha-dark"
                />

                {fileError && (
                  <p role="alert" className="mt-2 text-xs font-medium text-error">
                    {fileError}
                  </p>
                )}

                {previewUrl && (
                  <div className="mt-3 flex items-start gap-4 rounded-xl border border-beige bg-ivory/40 p-3">
                    <img
                      src={previewUrl}
                      alt="Pratinjau referensi desain kue"
                      className="h-24 w-24 shrink-0 rounded-lg border border-beige object-cover"
                    />
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="break-all font-semibold text-espresso">
                        {referenceFile?.name}
                      </p>
                      <p className="mt-0.5 text-warm-gray-dark">
                        Siap diunggah saat pengajuan dikirim.
                      </p>
                      <button
                        type="button"
                        onClick={handleClearFile}
                        className="mt-2 min-h-9 cursor-pointer rounded-lg border border-error/40 px-3 py-1 text-xs font-semibold text-error hover:bg-error/10"
                      >
                        Hapus Gambar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Jadwal Pengambilan */}
          <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
            <h3 className="text-lg font-bold text-espresso">
              2. Target Tanggal &amp; Waktu Pengambilan
            </h3>
            <p className="mt-1 text-xs text-warm-gray-dark">
              Pilih slot produksi yang tersedia atau tentukan tanggal target Anda untuk
              ditinjau ketersediaannya oleh Owner.
            </p>

            {!loadingSlots && slots.length > 0 && (
              <fieldset className="mt-4">
                <legend className="sr-only">Metode Jadwal Custom Cake</legend>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <label
                    className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-2 px-4 py-2.5 text-xs transition-colors ${
                      scheduleMode === "slot"
                        ? "border-mocha bg-ivory"
                        : "border-beige bg-white hover:border-gold"
                    }`}
                  >
                    <input
                      type="radio"
                      name="customScheduleMode"
                      checked={scheduleMode === "slot"}
                      onChange={() => setScheduleMode("slot")}
                      className="h-4 w-4 accent-mocha"
                    />
                    <span className="font-semibold text-espresso">
                      Pilih Slot Produksi Tersedia
                    </span>
                  </label>
                  <label
                    className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-2 px-4 py-2.5 text-xs transition-colors ${
                      scheduleMode === "manual"
                        ? "border-mocha bg-ivory"
                        : "border-beige bg-white hover:border-gold"
                    }`}
                  >
                    <input
                      type="radio"
                      name="customScheduleMode"
                      checked={scheduleMode === "manual"}
                      onChange={() => setScheduleMode("manual")}
                      className="h-4 w-4 accent-mocha"
                    />
                    <span className="font-semibold text-espresso">
                      Tentukan Tanggal Target Sendiri
                    </span>
                  </label>
                </div>
              </fieldset>
            )}

            {scheduleMode === "slot" && slots.length > 0 ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {slots.map((slot) => {
                  const checked = selectedSlotId === slot.id;
                  return (
                    <label
                      key={slot.id}
                      className={`flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 text-xs transition-colors ${
                        checked
                          ? "border-mocha bg-ivory"
                          : "border-beige bg-white hover:border-gold"
                      }`}
                    >
                      <input
                        type="radio"
                        name="custom_slot"
                        checked={checked}
                        onChange={() => setSelectedSlotId(slot.id)}
                        className="mt-1 h-4 w-4 accent-mocha"
                      />
                      <div>
                        <p className="text-sm font-semibold text-espresso">
                          {formatTanggal(slot.slot_date)}
                        </p>
                        <p className="mt-0.5 text-warm-gray-dark">
                          Pukul {formatJam(slot.start_time)} &ndash;{" "}
                          {formatJam(slot.end_time)} WIB
                        </p>
                        <p className="mt-1 font-semibold text-success">
                          Sisa kuota: {slot.remaining_capacity}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="custom-pickup-date"
                    className="mb-1.5 block text-xs font-semibold text-espresso"
                  >
                    Target Tanggal Pengambilan
                  </label>
                  <input
                    id="custom-pickup-date"
                    name="pickup_date"
                    type="date"
                    required
                    min={todayStr}
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-beige bg-white px-3.5 text-base text-espresso sm:text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="custom-pickup-time"
                    className="mb-1.5 block text-xs font-semibold text-espresso"
                  >
                    Jam Pengambilan (WIB)
                  </label>
                  <input
                    id="custom-pickup-time"
                    name="pickup_time"
                    type="time"
                    required
                    value={pickupTime}
                    onChange={(e) => setPickupTime(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-beige bg-white px-3.5 text-base text-espresso sm:text-sm"
                  />
                </div>
              </div>
            )}

            <div className="mt-5">
              <label
                htmlFor="custom-notes"
                className="mb-1.5 block text-xs font-semibold text-espresso"
              >
                Catatan Tambahan (Opsional)
              </label>
              <textarea
                id="custom-notes"
                name="notes"
                rows={2}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan alergi bahan, aksesori tambahan, atau kontak acara..."
                className="w-full rounded-xl border border-beige bg-white p-3.5 text-base text-espresso placeholder:text-warm-gray sm:text-sm"
              />
            </div>
          </section>
        </div>

        {/* Kolom Kanan: Alur Peninjauan & Submit */}
        <aside className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6 lg:sticky lg:top-24">
          <h3 className="font-serif text-xl font-semibold text-espresso">
            Alur Persetujuan Custom Cake
          </h3>
          <ol className="mt-4 space-y-3 border-b border-beige pb-5 text-xs text-warm-gray-dark">
            <li className="flex gap-2.5">
              <span className="font-bold text-mocha">1.</span>
              <span>Anda mengirimkan detail desain, rasa, ukuran, dan referensi foto.</span>
            </li>
            <li className="flex gap-2.5">
              <span className="font-bold text-mocha">2.</span>
              <span>
                <strong className="text-espresso">Owner</strong> meninjau kelayakan
                desain dan menetapkan harga penawaran serta estimasi selesai.
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="font-bold text-mocha">3.</span>
              <span>
                Anda menyetujui penawaran harga tersebut di halaman{" "}
                <strong className="text-espresso">Detail Pesanan</strong>.
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="font-bold text-mocha">4.</span>
              <span>
                Setelah disetujui, kuota slot dikunci dan Anda dapat membayar{" "}
                <strong className="text-espresso">DP 50%</strong>.
              </span>
            </li>
          </ol>

          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-gold/40 bg-ivory p-3.5 text-xs text-espresso">
            <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-mocha" />
            <p className="leading-relaxed">
              Belum ada biaya yang ditagihkan saat mengirim pengajuan. Anda tetap
              dapat membatalkan pengajuan sebelum masuk proses produksi.
            </p>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-5 flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-mocha px-5 py-3 text-sm font-semibold text-ivory shadow-sm transition-colors hover:bg-mocha-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Mengirim Pengajuan..." : "Kirim Pengajuan Custom Cake"}
          </button>
        </aside>
      </form>
    </div>
  );
}
