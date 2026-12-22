// =============================================================
// PENGATURAN TOKO & ATURAN OPERASIONAL (KHUSUS OWNER)
// Sesuai PRD §4.3, §9.3, §10.3, & §20
// =============================================================

import { useEffect, useState, type FormEvent } from "react";
import { toApiError } from "../../api/api-client";
import { getManageSettingsApi, updateSettingsApi } from "../../api/settings-api";
import { AlertIcon, CheckCircleIcon } from "../../components/Icons";
import TextField from "../../components/TextField";
import type { StoreSettings } from "../../types/settings";
import { formatDateTime } from "../../utils/order-helpers";

interface SettingsFormState {
  store_name: string;
  store_tagline: string;
  contact_phone: string;
  store_address: string;
  opening_hours: string;
  reservation_expiry_minutes: string;
  min_preorder_days: string;
  dp_refund_policy: string;
  late_pickup_policy: string;
  simulation_bank_name: string;
  simulation_account_number: string;
  simulation_account_holder: string;
}

function toFormState(s: StoreSettings): SettingsFormState {
  return {
    store_name: s.store_name,
    store_tagline: s.store_tagline,
    contact_phone: s.contact_phone ?? "",
    store_address: s.store_address ?? "",
    opening_hours: s.opening_hours,
    reservation_expiry_minutes: String(s.reservation_expiry_minutes),
    min_preorder_days: String(s.min_preorder_days),
    dp_refund_policy: s.dp_refund_policy,
    late_pickup_policy: s.late_pickup_policy,
    simulation_bank_name: s.simulation_bank_name,
    simulation_account_number: s.simulation_account_number,
    simulation_account_holder: s.simulation_account_holder,
  };
}

export default function SettingsPage() {
  const [savedSettings, setSavedSettings] = useState<StoreSettings | null>(null);
  const [form, setForm] = useState<SettingsFormState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadSettings = async () => {
      try {
        const { data } = await getManageSettingsApi();
        if (cancelled) return;
        const loaded = data.data ?? null;
        setSavedSettings(loaded);
        if (loaded) setForm(toFormState(loaded));
        setLoadError(null);
      } catch (err) {
        if (!cancelled) setLoadError(toApiError(err).message);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void loadSettings();
    return () => {
      cancelled = true;
    };
  }, []);

  const updateField = <K extends keyof SettingsFormState>(
    key: K,
    value: SettingsFormState[K]
  ) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setSaveMessage(null);
    setSaveError(null);
  };

  const handleReset = () => {
    if (!savedSettings) return;
    setForm(toFormState(savedSettings));
    setSaveMessage(null);
    setSaveError(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!form || isSaving) return;

    const expiryMinutes = Number(form.reservation_expiry_minutes);
    const minPreorderDays = Number(form.min_preorder_days);

    if (form.store_name.trim().length < 2) {
      setSaveError("Nama toko minimal 2 karakter.");
      return;
    }
    if (form.opening_hours.trim().length < 3) {
      setSaveError("Jam operasional wajib diisi (minimal 3 karakter).");
      return;
    }
    if (!Number.isInteger(expiryMinutes) || expiryMinutes < 5 || expiryMinutes > 1440) {
      setSaveError("Batas waktu reservasi DP harus bilangan bulat antara 5 hingga 1440 menit.");
      return;
    }
    if (!Number.isInteger(minPreorderDays) || minPreorderDays < 0 || minPreorderDays > 30) {
      setSaveError("Minimal hari Pre-order harus bilangan bulat antara 0 hingga 30 hari.");
      return;
    }
    if (form.dp_refund_policy.trim().length < 10) {
      setSaveError("Kebijakan pengembalian DP minimal 10 karakter.");
      return;
    }
    if (form.late_pickup_policy.trim().length < 10) {
      setSaveError("Kebijakan keterlambatan pengambilan minimal 10 karakter.");
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveMessage(null);

    try {
      const { data } = await updateSettingsApi({
        store_name: form.store_name.trim(),
        store_tagline: form.store_tagline.trim(),
        contact_phone: form.contact_phone.trim() || null,
        store_address: form.store_address.trim() || null,
        opening_hours: form.opening_hours.trim(),
        reservation_expiry_minutes: expiryMinutes,
        min_preorder_days: minPreorderDays,
        dp_refund_policy: form.dp_refund_policy.trim(),
        late_pickup_policy: form.late_pickup_policy.trim(),
        simulation_bank_name: form.simulation_bank_name.trim(),
        simulation_account_number: form.simulation_account_number.trim(),
        simulation_account_holder: form.simulation_account_holder.trim(),
      });

      const updated = data.data ?? null;
      if (updated) {
        setSavedSettings(updated);
        setForm(toFormState(updated));
      }
      setSaveMessage(data.message ?? "Pengaturan toko berhasil diperbarui.");
    } catch (err) {
      setSaveError(toApiError(err).message);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Memuat pengaturan toko">
        <div className="h-28 animate-pulse rounded-2xl border border-beige bg-white" />
        <div className="h-80 animate-pulse rounded-2xl border border-beige bg-white" />
      </div>
    );
  }

  if (loadError || !form) {
    return (
      <div className="rounded-2xl border border-beige bg-white p-8 text-center shadow-xs">
        <AlertIcon className="mx-auto h-10 w-10 text-error" />
        <h1 className="mt-4 text-xl font-bold text-espresso">
          Gagal Memuat Pengaturan Toko
        </h1>
        <p className="mt-2 text-sm text-warm-gray-dark">
          {loadError || "Tidak dapat membaca konfigurasi toko."}
        </p>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <header className="rounded-2xl border border-beige bg-white p-6 shadow-xs">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-mocha">
          Panel Owner · Konfigurasi Sistem
        </p>
        <h1 className="mt-1.5 font-serif text-2xl font-medium tracking-tight text-espresso sm:text-3xl">
          Pengaturan Toko
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-warm-gray-dark">
          Atur identitas toko, batas waktu reservasi DP 50%, aturan minimal Pre-order,
          kebijakan toko, dan detail rekening simulasi pembayaran.
        </p>
        {savedSettings?.updated_at && (
          <p className="mt-2 text-xs text-warm-gray-dark">
            Terakhir diperbarui: {formatDateTime(savedSettings.updated_at)}
          </p>
        )}
      </header>

      {savedSettings && !savedSettings.is_persisted && (
        <div
          role="status"
          className="rounded-2xl border border-warning/50 bg-warning/[0.08] px-5 py-4 text-xs leading-relaxed text-espresso"
        >
          <strong className="text-warning">Mode Default (Tabel Belum Dipasang):</strong>{" "}
          Pengaturan saat ini masih memakai nilai bawaan PRD karena tabel{" "}
          <code className="font-mono">store_settings</code> belum ada di Supabase.
          Jalankan <code className="font-mono">backend/docs/sql/store-settings.sql</code>{" "}
          di SQL Editor Supabase agar perubahan tersimpan permanen.
        </div>
      )}

      {saveMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-2xl border border-success/40 bg-success/[0.08] px-5 py-4 text-sm text-espresso"
        >
          <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-success" />
          <span>{saveMessage}</span>
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-error/40 bg-error/[0.08] px-5 py-4 text-sm text-espresso"
        >
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-error" />
          <span>{saveError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. Identitas & Kontak Toko */}
        <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
          <h2 className="text-lg font-bold text-espresso">1. Identitas &amp; Operasional Toko</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <TextField
              id="setting-store-name"
              label="Nama Toko"
              required
              value={form.store_name}
              onChange={(e) => updateField("store_name", e.target.value)}
              disabled={isSaving}
            />
            <TextField
              id="setting-store-tagline"
              label="Tagline Toko"
              required
              value={form.store_tagline}
              onChange={(e) => updateField("store_tagline", e.target.value)}
              disabled={isSaving}
            />
            <TextField
              id="setting-opening-hours"
              label="Jam Operasional Pengambilan"
              required
              placeholder="09:00 - 20:00 WIB"
              value={form.opening_hours}
              onChange={(e) => updateField("opening_hours", e.target.value)}
              disabled={isSaving}
            />
            <TextField
              id="setting-contact-phone"
              label="Nomor Kontak / WhatsApp Toko"
              placeholder="081234567890"
              value={form.contact_phone}
              onChange={(e) => updateField("contact_phone", e.target.value)}
              disabled={isSaving}
            />
          </div>

          <div className="mt-4">
            <label
              htmlFor="setting-store-address"
              className="mb-2 block text-sm font-medium text-espresso"
            >
              Alamat Lengkap Toko (Pengambilan Kue)
            </label>
            <textarea
              id="setting-store-address"
              rows={2}
              maxLength={500}
              value={form.store_address}
              onChange={(e) => updateField("store_address", e.target.value)}
              disabled={isSaving}
              placeholder="Masukkan alamat lengkap toko untuk lokasi pengambilan pesanan..."
              className="w-full rounded-xl border border-beige bg-ivory/40 p-3.5 text-sm text-espresso placeholder:text-warm-gray focus:border-mocha focus:outline-none focus:ring-4 focus:ring-gold/25"
            />
          </div>
        </section>

        {/* 2. Aturan Booking & Reservasi */}
        <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
          <h2 className="text-lg font-bold text-espresso">
            2. Aturan Booking, Reservasi &amp; Pre-order
          </h2>
          <p className="mt-1 text-xs text-warm-gray-dark">
            Pengaturan di bawah ini langsung memengaruhi perhitungan batas waktu bayar
            DP pesanan baru dan validasi tanggal Pre-order.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <TextField
                id="setting-expiry-minutes"
                type="number"
                min={5}
                max={1440}
                required
                label="Batas Waktu Reservasi DP (Menit)"
                value={form.reservation_expiry_minutes}
                onChange={(e) =>
                  updateField("reservation_expiry_minutes", e.target.value)
                }
                disabled={isSaving}
              />
              <p className="mt-1.5 text-xs text-warm-gray-dark">
                Default PRD: <strong>30 menit</strong> (rentang 5 – 1440 menit).
              </p>
            </div>

            <div>
              <TextField
                id="setting-min-preorder"
                type="number"
                min={0}
                max={30}
                required
                label="Minimal Hari Persiapan Pre-order (H-N)"
                value={form.min_preorder_days}
                onChange={(e) => updateField("min_preorder_days", e.target.value)}
                disabled={isSaving}
              />
              <p className="mt-1.5 text-xs text-warm-gray-dark">
                Isi <strong>0</strong> jika Pre-order boleh pada hari yang sama selama
                kuota slot tersedia, atau mis. <strong>1</strong> untuk minimal H-1.
              </p>
            </div>
          </div>
        </section>

        {/* 3. Kebijakan Pembatalan & Pengambilan */}
        <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6 space-y-4">
          <h2 className="text-lg font-bold text-espresso">
            3. Kebijakan Toko (PRD §8.2 &amp; §20)
          </h2>

          <div>
            <label
              htmlFor="setting-dp-refund-policy"
              className="mb-2 block text-sm font-medium text-espresso"
            >
              Kebijakan Pembatalan &amp; Pengembalian DP
            </label>
            <textarea
              id="setting-dp-refund-policy"
              rows={3}
              required
              minLength={10}
              maxLength={1000}
              value={form.dp_refund_policy}
              onChange={(e) => updateField("dp_refund_policy", e.target.value)}
              disabled={isSaving}
              className="w-full rounded-xl border border-beige bg-ivory/40 p-3.5 text-sm text-espresso focus:border-mocha focus:outline-none focus:ring-4 focus:ring-gold/25"
            />
          </div>

          <div>
            <label
              htmlFor="setting-late-pickup-policy"
              className="mb-2 block text-sm font-medium text-espresso"
            >
              Kebijakan Keterlambatan Pengambilan &amp; Penyimpanan
            </label>
            <textarea
              id="setting-late-pickup-policy"
              rows={3}
              required
              minLength={10}
              maxLength={1000}
              value={form.late_pickup_policy}
              onChange={(e) => updateField("late_pickup_policy", e.target.value)}
              disabled={isSaving}
              className="w-full rounded-xl border border-beige bg-ivory/40 p-3.5 text-sm text-espresso focus:border-mocha focus:outline-none focus:ring-4 focus:ring-gold/25"
            />
          </div>
        </section>

        {/* 4. Rekening Simulasi Pembayaran */}
        <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
          <h2 className="text-lg font-bold text-espresso">
            4. Informasi Rekening Simulasi (Data Dummy)
          </h2>
          <p className="mt-1 text-xs text-warm-gray-dark">
            Ditampilkan pada halaman instruksi pembayaran simulasi Customer (bukan
            rekening perbankan asli).
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <TextField
              id="setting-bank-name"
              label="Nama Bank Simulasi"
              required
              value={form.simulation_bank_name}
              onChange={(e) => updateField("simulation_bank_name", e.target.value)}
              disabled={isSaving}
            />
            <TextField
              id="setting-account-number"
              label="Nomor Rekening Simulasi"
              required
              value={form.simulation_account_number}
              onChange={(e) =>
                updateField("simulation_account_number", e.target.value)
              }
              disabled={isSaving}
            />
            <TextField
              id="setting-account-holder"
              label="Nama Pemilik Rekening"
              required
              value={form.simulation_account_holder}
              onChange={(e) =>
                updateField("simulation_account_holder", e.target.value)
              }
              disabled={isSaving}
            />
          </div>
        </section>

        {/* Tombol Simpan */}
        <div className="flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-beige bg-white p-4 shadow-xs">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleReset}
            className="min-h-11 cursor-pointer rounded-xl border border-beige px-5 py-2.5 text-xs font-semibold text-espresso hover:bg-ivory disabled:opacity-50"
          >
            Urungkan Perubahan
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="min-h-11 cursor-pointer rounded-xl bg-mocha px-6 py-2.5 text-xs font-semibold text-ivory shadow-sm transition-colors hover:bg-mocha-dark disabled:opacity-50"
          >
            {isSaving ? "Menyimpan Pengaturan..." : "Simpan Pengaturan Toko"}
          </button>
        </div>
      </form>
    </section>
  );
}
