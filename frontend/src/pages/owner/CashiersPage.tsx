// =============================================================
// MANAJEMEN AKUN CASHIER (KHUSUS OWNER)
// Sesuai PRD §4.2, §4.3, §10.3, & §11 FR-14
// =============================================================

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { toApiError } from "../../api/api-client";
import {
  createCashierApi,
  listCashiersApi,
  toggleCashierStatusApi,
  updateCashierApi,
} from "../../api/cashier-api";
import {
  AlertIcon,
  // CheckCircleIcon,
  EyeIcon,
  EyeOffIcon,
} from "../../components/Icons";
import TextField from "../../components/TextField";
import UserAvatar from "../../components/UserAvatar";
import type { CashierAccount, CashierSummary } from "../../types/cashier";
import { formatDateTime } from "../../utils/order-helpers";

type StatusFilter = "all" | "active" | "inactive";

const NAME_RE = /^[\p{L}\p{N} .'-]+$/u;
const PHONE_RE = /^(\+62|62|0)8[0-9]{8,12}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validatePassword(pw: string): string | null {
  if (pw.length < 8) return "Password minimal 8 karakter.";
  if (pw.length > 72) return "Password maksimal 72 karakter.";
  if (!/[A-Za-z]/.test(pw)) return "Password harus mengandung huruf.";
  if (!/[0-9]/.test(pw)) return "Password harus mengandung angka.";
  return null;
}

export default function CashiersPage() {
  const [cashiers, setCashiers] = useState<CashierAccount[]>([]);
  const [summary, setSummary] = useState<CashierSummary>({
    total: 0,
    active: 0,
    inactive: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const successDialogRef = useRef<HTMLDialogElement>(null);

  const showSuccess = (message: string) => {
    setFeedbackMessage(message);
    const dialog = successDialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  };

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Modal Tambah / Edit
  const formDialogRef = useRef<HTMLDialogElement>(null);
  const [editingCashier, setEditingCashier] = useState<CashierAccount | null>(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal Konfirmasi Aktif / Nonaktif
  const statusDialogRef = useRef<HTMLDialogElement>(null);
  const [statusTarget, setStatusTarget] = useState<CashierAccount | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  const fetchCashiers = useCallback(async () => {
    try {
      const { data } = await listCashiersApi({
        status: statusFilter === "all" ? undefined : statusFilter,
        search: searchQuery.trim() || undefined,
      });
      setCashiers(data.data?.cashiers ?? []);
      setSummary(
        data.data?.summary ?? { total: 0, active: 0, inactive: 0 }
      );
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
        const { data } = await listCashiersApi({
          status: statusFilter === "all" ? undefined : statusFilter,
          search: searchQuery.trim() || undefined,
        });
        if (cancelled) return;
        setCashiers(data.data?.cashiers ?? []);
        setSummary(
          data.data?.summary ?? { total: 0, active: 0, inactive: 0 }
        );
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

  const openCreateModal = () => {
    setEditingCashier(null);
    setFormName("");
    setFormEmail("");
    setFormPhone("");
    setFormPassword("");
    setShowPassword(false);
    setFormError(null);
    formDialogRef.current?.showModal();
  };

  const openEditModal = (cashier: CashierAccount) => {
    setEditingCashier(cashier);
    setFormName(cashier.full_name);
    setFormEmail(cashier.email);
    setFormPhone(cashier.phone ?? "");
    setFormPassword("");
    setShowPassword(false);
    setFormError(null);
    formDialogRef.current?.showModal();
  };

  const closeFormModal = () => {
    if (isSubmitting) return;
    formDialogRef.current?.close();
  };

  const handleSubmitForm = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedName = formName.trim();
    const trimmedEmail = formEmail.trim().toLowerCase();
    const trimmedPhone = formPhone.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setFormError("Nama lengkap harus 2 hingga 100 karakter.");
      return;
    }
    if (!NAME_RE.test(trimmedName)) {
      setFormError(
        "Nama hanya boleh berisi huruf, angka, spasi, titik, apostrof, dan strip."
      );
      return;
    }
    if (!editingCashier && !EMAIL_RE.test(trimmedEmail)) {
      setFormError("Format email tidak valid.");
      return;
    }
    if (trimmedPhone && !PHONE_RE.test(trimmedPhone)) {
      setFormError("Format nomor telepon tidak valid.");
      return;
    }

    if (!editingCashier) {
      const pwError = validatePassword(formPassword);
      if (pwError) {
        setFormError(pwError);
        return;
      }
    } else if (formPassword.length > 0) {
      const pwError = validatePassword(formPassword);
      if (pwError) {
        setFormError(pwError);
        return;
      }
    }

    setIsSubmitting(true);
    setFormError(null);

    try {
      if (editingCashier) {
        const { data } = await updateCashierApi(editingCashier.id, {
          full_name: trimmedName,
          phone: trimmedPhone || null,
          ...(formPassword.length > 0 ? { password: formPassword } : {}),
        });
        showSuccess(
          data.message ?? "Akun kasir berhasil diperbarui."
        );
      } else {
        const { data } = await createCashierApi({
          full_name: trimmedName,
          email: trimmedEmail,
          password: formPassword,
          phone: trimmedPhone || null,
        });
        showSuccess(
          data.message ?? "Akun Kasir baru berhasil dibuat."
        );
      }

      formDialogRef.current?.close();
      await fetchCashiers();
    } catch (err) {
      setFormError(toApiError(err).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const openStatusDialog = (cashier: CashierAccount) => {
    setStatusTarget(cashier);
    statusDialogRef.current?.showModal();
  };

  const closeStatusDialog = () => {
    if (isTogglingStatus) return;
    statusDialogRef.current?.close();
    setStatusTarget(null);
  };

  const handleConfirmToggleStatus = async () => {
    if (!statusTarget || isTogglingStatus) return;
    const nextActive = !statusTarget.is_active;

    setIsTogglingStatus(true);
    setLoadError(null);
    try {
      const { data } = await toggleCashierStatusApi(statusTarget.id, nextActive);
      statusDialogRef.current?.close();
      setStatusTarget(null);
      showSuccess(
        data.message ??
        (nextActive
          ? "Akun Cashier berhasil diaktifkan kembali."
          : "Akun Cashier berhasil dinonaktifkan.")
      );
      await fetchCashiers();
    } catch (err) {
      statusDialogRef.current?.close();
      setStatusTarget(null);
      setLoadError(toApiError(err).message);
    } finally {
      setIsTogglingStatus(false);
    }
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 rounded-2xl border border-beige bg-white p-6 shadow-xs sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="mt-1.5 font-serif text-2xl font-medium tracking-tight text-espresso sm:text-3xl">
            Manajemen Akun Cashier
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-warm-gray-dark">
            Buat akun kasir baru, perbarui data atau reset password, serta aktif/nonaktifkan
            akses login tanpa menghapus riwayat transaksi.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-mocha px-5 py-2.5 text-xs font-semibold text-ivory transition-colors hover:bg-mocha-dark"
        >
          + Tambah Akun Cashier
        </button>
      </header>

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
      <div className="flex flex-col gap-4 rounded-2xl border border-beige bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-52">
          <label htmlFor="cashier-status-filter" className="sr-only">
            Filter status akun Kasir
          </label>
          <select
            id="cashier-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="min-h-11 w-full cursor-pointer appearance-none rounded-xl border border-beige bg-ivory/40 py-2 pl-3.5 pr-10 text-sm text-espresso focus:border-mocha focus:outline-none"
          >
            <option value="all">Semua Akun</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>

          {/* Panah kustom */}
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

        <search className="w-full sm:max-w-xs">
          <label htmlFor="cashier-search" className="sr-only">
            Cari nama, email, atau nomor HP Cashier
          </label>
          <input
            id="cashier-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, email, atau nomor HP..."
            className="min-h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3.5 text-sm text-espresso placeholder:text-warm-gray"
          />
        </search>
      </div>

      {/* Tabel Akun Cashier */}
      <div className="overflow-hidden rounded-2xl border border-beige bg-white shadow-xs">
        {isLoading ? (
          <div className="space-y-3 p-6" role="status" aria-label="Memuat daftar Cashier">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-14 animate-pulse rounded-xl bg-ivory" />
            ))}
          </div>
        ) : cashiers.length === 0 ? (
          <div className="p-10 text-center">
            <h2 className="font-serif text-xl font-semibold text-espresso">
              {summary.total === 0
                ? "Belum ada akun Cashier"
                : "Akun Cashier tidak ditemukan"}
            </h2>
            <p className="mt-1.5 text-sm text-warm-gray-dark">
              {summary.total === 0
                ? "Tambahkan akun Cashier pertama agar petugas kasir dapat login dan memproses pesanan."
                : "Ubah filter status atau kata kunci pencarian Anda."}
            </p>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="cashiers-table-caption"
            className="responsive-table-wrapper"
          >
            <table className="responsive-table w-full border-collapse text-left text-sm">
              <caption id="cashiers-table-caption" className="sr-only">
                Daftar akun petugas Cashier Booking Cake
              </caption>
              <thead>
                <tr className="border-b border-beige bg-ivory/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-warm-gray-dark">
                  <th scope="col" className="px-5 py-3">Petugas Cashier</th>
                  <th scope="col" className="px-4 py-3">Telepon</th>
                  <th scope="col" className="px-4 py-3">Login Terakhir</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="w-px whitespace-nowrap px-5 py-3 text-center">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-beige/70">
                {cashiers.map((c) => (
                  <tr
                    key={c.id}
                    className={c.is_active ? "hover:bg-ivory/40" : "bg-ivory/30"}
                  >
                    <th scope="row" className="px-5 py-4 text-left">
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          name={c.full_name}
                          url={c.avatar_url}
                          className="h-9 w-9 text-xs"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-espresso">
                            {c.full_name}
                          </p>
                          <p className="truncate text-xs font-normal text-warm-gray-dark">
                            {c.email}
                          </p>
                        </div>
                      </div>
                    </th>

                    <td data-label="Telepon" className="px-4 py-4 text-xs text-espresso">
                      {c.phone || <span className="text-warm-gray">—</span>}
                    </td>

                    <td
                      data-label="Login Terakhir"
                      className="px-4 py-4 text-xs text-warm-gray-dark"
                    >
                      {c.last_sign_in_at
                        ? formatDateTime(c.last_sign_in_at)
                        : "Belum pernah login"}
                    </td>

                    <td data-label="Status" className="px-4 py-4 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${c.is_active
                          ? "bg-success/15 text-success"
                          : "bg-beige text-warm-gray-dark"
                          }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${c.is_active ? "bg-success" : "bg-warm-gray"
                            }`}
                        />
                        {c.is_active ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>

                    <td
                      data-label="Aksi"
                      className="w-px whitespace-nowrap px-5 py-4 text-center"
                    >
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          className="min-h-10 cursor-pointer rounded-xl border border-mocha px-3 py-1.5 text-xs font-semibold text-mocha hover:bg-mocha hover:text-ivory"
                        >
                          Edit / Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => openStatusDialog(c)}
                          className={`min-h-10 cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold ${c.is_active
                            ? "border-error/50 text-error hover:bg-error/10"
                            : "border-success/50 text-success hover:bg-success/10"
                            }`}
                        >
                          {c.is_active ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit & Reset Password Cashier */}
      <dialog
        ref={formDialogRef}
        aria-labelledby="cashier-form-title"
        onCancel={(e) => {
          if (isSubmitting) e.preventDefault();
          else closeFormModal();
        }}
        className="m-auto w-[min(94vw,30rem)] rounded-2xl border border-beige bg-white p-6 text-espresso shadow-2xl"
      >
        <h2 id="cashier-form-title" className="font-serif text-xl font-semibold">
          {editingCashier ? "Edit Akun Cashier" : "Tambah Akun Cashier Baru"}
        </h2>
        <p className="mt-1 text-xs text-warm-gray-dark">
          {editingCashier
            ? "Perbarui nama/nomor HP atau isi password baru untuk mereset akses login."
            : "Akun yang dibuat langsung aktif dan dapat digunakan untuk login di halaman Masuk."}
        </p>

        <form onSubmit={handleSubmitForm} noValidate className="mt-5 space-y-4">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-error/40 bg-error/[0.08] px-3.5 py-2.5 text-xs text-espresso"
            >
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-error" />
              <span>{formError}</span>
            </div>
          )}

          <TextField
            id="cashier-name"
            name="full_name"
            type="text"
            label="Nama Lengkap"
            placeholder="Masukkan Nama"
            required
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            disabled={isSubmitting}
          />

          <TextField
            id="cashier-email"
            name="email"
            type="email"
            label="Email Login"
            placeholder="Masukkan email"
            required
            value={formEmail}
            onChange={(e) => setFormEmail(e.target.value)}
            disabled={Boolean(editingCashier) || isSubmitting}
          />

          <TextField
            id="cashier-phone"
            name="phone"
            type="tel"
            label="Nomor Telepon"
            placeholder="Masukkan Nomor Telepon"
            value={formPhone}
            onChange={(e) => setFormPhone(e.target.value)}
            disabled={isSubmitting}
          />

          <TextField
            id="cashier-password"
            name="password"
            type={showPassword ? "text" : "password"}
            label={
              editingCashier
                ? "Masukkan Password Baru"
                : "Masukkan Password"
            }
            placeholder="Minimal 8 karakter"
            required={!editingCashier}
            value={formPassword}
            onChange={(e) => setFormPassword(e.target.value)}
            disabled={isSubmitting}
            trailing={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                aria-pressed={showPassword}
                className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-warm-gray-dark hover:bg-ivory hover:text-espresso"
              >
                {showPassword ? (
                  <EyeOffIcon className="h-4 w-4" />
                ) : (
                  <EyeIcon className="h-4 w-4" />
                )}
              </button>
            }
          />

          <div className="flex flex-wrap justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={closeFormModal}
              className="min-h-11 cursor-pointer rounded-xl border border-beige px-4 py-2 text-xs font-semibold text-espresso hover:bg-ivory disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-11 cursor-pointer rounded-xl bg-mocha px-5 py-2 text-xs font-semibold text-ivory hover:bg-mocha-dark disabled:opacity-50"
            >
              {isSubmitting
                ? "Menyimpan..."
                : editingCashier
                  ? "Simpan Perubahan"
                  : "Buat Akun Cashier"}
            </button>
          </div>
        </form>
      </dialog>

      {/* Modal Konfirmasi Aktifkan / Nonaktifkan Cashier */}
      <dialog
        ref={statusDialogRef}
        aria-labelledby="cashier-status-title"
        onCancel={(e) => {
          if (isTogglingStatus) e.preventDefault();
          else closeStatusDialog();
        }}
        className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-beige bg-white p-6 text-espresso shadow-2xl"
      >
        <h2 id="cashier-status-title" className="font-serif text-xl font-semibold">
          {statusTarget?.is_active
            ? `Nonaktifkan Akun ${statusTarget.full_name}?`
            : `Aktifkan Kembali ${statusTarget?.full_name}?`}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-warm-gray-dark">
          {statusTarget?.is_active
            ? "Kasir ini tidak akan bisa login atau memproses pesanan selama dinonaktifkan. Riwayat transaksi lamanya tetap tersimpan dan akun dapat diaktifkan lagi kapan saja."
            : "Kasir ini akan langsung dapat login dan mengakses Panel Cashier kembali."}
        </p>

        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <button
            type="button"
            autoFocus
            disabled={isTogglingStatus}
            onClick={closeStatusDialog}
            className="min-h-11 cursor-pointer rounded-xl border border-beige px-4 py-2 text-xs font-semibold text-espresso hover:bg-ivory disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isTogglingStatus}
            onClick={() => void handleConfirmToggleStatus()}
            className={`min-h-11 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${statusTarget?.is_active
              ? "bg-error hover:opacity-90"
              : "bg-success hover:opacity-90"
              }`}
          >
            {isTogglingStatus
              ? "Memproses..."
              : statusTarget?.is_active
                ? "Ya, Nonaktifkan"
                : "Ya, Aktifkan"}
          </button>
        </div>
      </dialog>

      {/* Alert Sukses di Tengah Layar */}
      <dialog
        ref={successDialogRef}
        aria-labelledby="success-title"
        onClose={() => setFeedbackMessage(null)}
        onClick={(e) => {
          // klik area gelap di luar kartu untuk menutup
          if (e.target === e.currentTarget) successDialogRef.current?.close();
        }}
        className="m-auto w-[min(90vw,22rem)] rounded-2xl border border-beige bg-white p-7 text-center text-espresso shadow-2xl backdrop:bg-black/40"
      >
        {feedbackMessage && (
          <>
            <svg
              viewBox="0 0 52 52"
              className="mx-auto h-20 w-20"
              aria-hidden="true"
            >
              <circle
                cx="26"
                cy="26"
                r="24"
                className="success-circle fill-success/15 stroke-success"
                strokeWidth="2"
              />
              <path
                d="M15 27 l8 8 l15 -16"
                fill="none"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="success-check stroke-success"
              />
            </svg>

            <h2 id="success-title" className="mt-4 font-serif text-xl font-semibold">
              Berhasil!
            </h2>
            <p className="mt-1.5 text-sm text-warm-gray-dark">{feedbackMessage}</p>

            <button
              type="button"
              autoFocus
              onClick={() => successDialogRef.current?.close()}
              className="mt-6 min-h-11 w-full cursor-pointer rounded-xl bg-mocha px-5 py-2 text-xs font-semibold text-ivory hover:bg-mocha-dark"
            >
              Oke
            </button>
          </>
        )}
      </dialog>
    </section>
  );
}
