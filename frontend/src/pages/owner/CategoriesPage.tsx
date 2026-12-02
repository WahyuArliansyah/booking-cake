// =============================================================
// MANAJEMEN KATEGORI (OWNER) — PRD §10.3 & §13.2
// REDESIGN — Tampilan saja, logic tidak berubah
// =============================================================

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toApiError } from "../../api/api-client";
import {
  createCategoryApi,
  getManageCategoriesApi,
  updateCategoryApi,
} from "../../api/category-api";
import { AlertIcon, CheckCircleIcon } from "../../components/Icons";
import TextField from "../../components/TextField";
import type { Category } from "../../types/category";

type StatusFilter = "all" | "active" | "inactive";

// --- Ikon inline (tidak menambah dependency) ---
function PlusIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className={className} aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
function PencilIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}
function PowerIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 2v10" />
      <path d="M18.4 6.6a9 9 0 1 1-12.77.04" />
    </svg>
  );
}
function SearchIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" className={className} aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.2-3.2" />
    </svg>
  );
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formActive, setFormActive] = useState(true);
  const [formErrors, setFormErrors] = useState<{ name?: string; description?: string }>({});
  const [formSubmitError, setFormSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // State baru: target konfirmasi nonaktifkan (untuk safety)
  const [confirmTarget, setConfirmTarget] = useState<Category | null>(null);
  const confirmDialogRef = useRef<HTMLDialogElement>(null);

  const loadCategoriesData = useCallback(async () => {
    try {
      const { data } = await getManageCategoriesApi();
      setCategories(data.data ?? []);
      setLoadError(null);
    } catch (error) {
      setLoadError(toApiError(error).message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    await loadCategoriesData();
  }, [loadCategoriesData]);

  useEffect(() => {
    void loadCategoriesData();
  }, [loadCategoriesData]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categories.filter((cat) => {
      if (statusFilter === "active" && !cat.is_active) return false;
      if (statusFilter === "inactive" && cat.is_active) return false;
      if (!q) return true;
      return (
        cat.name.toLowerCase().includes(q) ||
        (cat.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [categories, searchQuery, statusFilter]);

  // Statistik ringan untuk header
  const stats = useMemo(() => {
    const active = categories.filter((c) => c.is_active).length;
    return { total: categories.length, active, inactive: categories.length - active };
  }, [categories]);

  const openCreateModal = () => {
    setEditingCategory(null);
    setFormName("");
    setFormDescription("");
    setFormActive(true);
    setFormErrors({});
    setFormSubmitError(null);
    dialogRef.current?.showModal();
  };

  const openEditModal = (category: Category) => {
    setEditingCategory(category);
    setFormName(category.name);
    setFormDescription(category.description ?? "");
    setFormActive(category.is_active);
    setFormErrors({});
    setFormSubmitError(null);
    dialogRef.current?.showModal();
  };

  const closeModal = () => {
    if (isSubmitting) return;
    dialogRef.current?.close();
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedName = formName.trim();
    const trimmedDesc = formDescription.trim();
    const errors: { name?: string; description?: string } = {};

    if (trimmedName.length < 2) errors.name = "Nama kategori minimal 2 karakter.";
    else if (trimmedName.length > 60) errors.name = "Nama kategori maksimal 60 karakter.";

    if (trimmedDesc.length > 300) errors.description = "Deskripsi maksimal 300 karakter.";

    setFormErrors(errors);
    setFormSubmitError(null);

    if (Object.keys(errors).length > 0) {
      if (errors.name) nameInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingCategory) {
        const { data } = await updateCategoryApi(editingCategory.id, {
          name: trimmedName,
          description: trimmedDesc || null,
          is_active: formActive,
        });
        if (data.data) {
          setCategories((prev) =>
            prev.map((item) => (item.id === editingCategory.id ? data.data! : item))
          );
        }
        setFeedbackMessage(`Kategori "${trimmedName}" berhasil diperbarui.`);
      } else {
        const { data } = await createCategoryApi({
          name: trimmedName,
          description: trimmedDesc || null,
          is_active: formActive,
        });
        if (data.data) setCategories((prev) => [data.data!, ...prev]);
        setFeedbackMessage(`Kategori "${trimmedName}" berhasil ditambahkan.`);
      }
      dialogRef.current?.close();
    } catch (error) {
      const { message, fields } = toApiError(error);
      setFormErrors({ name: fields.name, description: fields.description });
      setFormSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Versi toggle dengan konfirmasi saat nonaktifkan
  const requestToggleActive = (category: Category) => {
    if (togglingId) return;
    if (category.is_active) {
      // Nonaktifkan → minta konfirmasi
      setConfirmTarget(category);
      confirmDialogRef.current?.showModal();
      return;
    }
    void handleToggleActive(category);
  };

  const handleToggleActive = async (category: Category) => {
    if (togglingId) return;
    setTogglingId(category.id);
    setFeedbackMessage(null);
    setLoadError(null);

    try {
      const { data } = await updateCategoryApi(category.id, {
        is_active: !category.is_active,
      });
      if (data.data) {
        setCategories((prev) =>
          prev.map((item) => (item.id === category.id ? data.data! : item))
        );
      }
      setFeedbackMessage(
        `Kategori "${category.name}" ${!category.is_active ? "diaktifkan" : "dinonaktifkan"}.`
      );
    } catch (error) {
      setLoadError(toApiError(error).message);
    } finally {
      setTogglingId(null);
      confirmDialogRef.current?.close();
      setConfirmTarget(null);
    }
  };

  return (
    <section className="space-y-6">
      {/* ============ HEADER — minimalis, tanpa card wrapper ============ */}
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="inline-flex items-center rounded-full bg-gold/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-mocha">
              Master Data
            </span>
            <span className="text-warm-gray">·</span>
            <span className="text-warm-gray-dark">Katalog</span>
          </div>

          <h1 className="mt-3 text-[28px] font-bold leading-tight tracking-tight text-espresso sm:text-[32px]">
            Manajemen Kategori
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-warm-gray-dark">
            Kelola kategori produk kue yang tampil di katalog Booking Cake.
          </p>

          {/* Statistik inline */}
          {!isLoading && categories.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-warm-gray-dark">
                <span className="h-1.5 w-1.5 rounded-full bg-mocha" />
                <span className="font-semibold text-espresso">{stats.total}</span> total
              </span>
              <span className="inline-flex items-center gap-1.5 text-warm-gray-dark">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                <span className="font-semibold text-espresso">{stats.active}</span> aktif
              </span>
              <span className="inline-flex items-center gap-1.5 text-warm-gray-dark">
                <span className="h-1.5 w-1.5 rounded-full bg-warm-gray" />
                <span className="font-semibold text-espresso">{stats.inactive}</span> nonaktif
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-sm transition-all hover:bg-mocha-dark hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/30 active:scale-[0.98]"
        >
          <PlusIcon className="h-4 w-4" />
          Tambah Kategori
        </button>
      </header>

      {/* ============ FEEDBACK & ERROR — lebih tipis, less loud ============ */}
      {feedbackMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-success/25 bg-success/[0.06] px-4 py-2.5 text-sm text-espresso"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircleIcon className="h-4.5 w-4.5 shrink-0 text-success" />
            <span>{feedbackMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMessage(null)}
            aria-label="Tutup pemberitahuan"
            className="cursor-pointer rounded-md px-2 py-1 text-xs font-semibold text-warm-gray-dark hover:bg-white/70 hover:text-espresso"
          >
            Tutup
          </button>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error/25 bg-error/[0.05] px-4 py-2.5 text-sm text-espresso"
        >
          <div className="flex items-center gap-2.5">
            <AlertIcon className="h-4.5 w-4.5 shrink-0 text-error" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={fetchCategories}
            className="cursor-pointer rounded-lg border border-error/30 bg-white px-3 py-1.5 text-xs font-semibold text-error hover:bg-error/10"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* ============ CARD UTAMA: Toolbar + Tabel ============ */}
      <div className="overflow-hidden rounded-2xl border border-beige/80 bg-white shadow-[0_1px_2px_rgba(48,37,31,0.04)]">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-beige/70 bg-ivory/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <search className="relative w-full sm:max-w-sm">
            <label htmlFor="category-search" className="sr-only">
              Cari kategori
            </label>
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-warm-gray" />
            <input
              id="category-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau deskripsi…"
              className="h-10 w-full rounded-lg border border-beige bg-white pl-10 pr-4 text-sm text-espresso outline-none placeholder:text-warm-gray focus:border-mocha focus:ring-4 focus:ring-gold/20"
            />
          </search>

          {/* Segmented control */}
          <div
            role="tablist"
            aria-label="Filter status kategori"
            className="inline-flex items-center gap-0.5 rounded-lg border border-beige bg-white p-0.5"
          >
            {(
              [
                { value: "all", label: "Semua" },
                { value: "active", label: "Aktif" },
                { value: "inactive", label: "Nonaktif" },
              ] as const
            ).map((opt) => {
              const isActive = statusFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setStatusFilter(opt.value)}
                  className={`min-h-9 cursor-pointer rounded-md px-3.5 text-xs font-semibold transition-all ${isActive
                    ? "bg-mocha text-ivory shadow-sm"
                    : "text-warm-gray-dark hover:bg-ivory hover:text-espresso"
                    }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Konten */}
        {isLoading ? (
          <div className="space-y-2.5 p-5 sm:p-6" role="status" aria-label="Memuat daftar kategori">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-14 animate-pulse rounded-xl bg-ivory/70" />
            ))}
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ivory text-mocha/60">
              <SearchIcon className="h-5 w-5" />
            </div>
            <p className="mt-4 text-base font-semibold text-espresso">
              {categories.length === 0 ? "Belum ada kategori" : "Kategori tidak ditemukan"}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-warm-gray-dark">
              {categories.length === 0
                ? "Tambahkan kategori pertama Anda agar produk bisa dikelompokkan."
                : "Coba ubah kata kunci pencarian atau filter status."}
            </p>
            {categories.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-5 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-mocha px-4 py-2 text-sm font-semibold text-ivory hover:bg-mocha-dark"
              >
                <PlusIcon className="h-4 w-4" />
                Tambah Kategori Pertama
              </button>
            )}
          </div>
        ) : (
          <div tabIndex={0} role="region" aria-labelledby="categories-table-caption" className="responsive-table-wrapper">
            <table className="responsive-table w-full border-collapse text-left text-sm">
              <caption id="categories-table-caption" className="sr-only">
                Daftar kategori produk Booking Cake
              </caption>
              <thead>
                <tr className="border-b border-beige/70 bg-white text-[11px] font-semibold uppercase tracking-[0.06em] text-warm-gray">
                  <th scope="col" className="px-5 py-3 sm:px-6">Kategori</th>
                  <th scope="col" className="px-4 py-3">Deskripsi</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="w-px whitespace-nowrap px-6 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-beige/60">
                {filteredCategories.map((cat) => {
                  const isToggling = togglingId === cat.id;
                  const isInactive = !cat.is_active;
                  return (
                    <tr
                      key={cat.id}
                      className={`group transition-colors ${isInactive ? "bg-ivory/30" : "hover:bg-ivory/50"}`}
                    >
                      {/* Nama + indikator warna kiri */}
                      <th scope="row" className="relative px-5 py-4 text-left sm:px-6">
                        <div className="flex items-center gap-3">
                          <span
                            className={`h-8 w-1 shrink-0 rounded-full ${isInactive ? "bg-beige" : "bg-gold/70"
                              }`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <div className={`truncate font-semibold ${isInactive ? "text-warm-gray-dark" : "text-espresso"}`}>
                              {cat.name}
                            </div>
                          </div>
                        </div>
                      </th>

                      <td data-label="Deskripsi" className="max-w-xs px-4 py-4 text-warm-gray-dark">
                        <span className={`line-clamp-2 ${isInactive ? "italic text-warm-gray" : ""}`}>
                          {cat.description || <span className="italic text-warm-gray">—</span>}
                        </span>
                      </td>

                      <td data-label="Status" className="px-4 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${isInactive
                            ? "bg-beige/60 text-warm-gray-dark"
                            : "bg-success/10 text-success"
                            }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${isInactive ? "bg-warm-gray" : "bg-success"}`} />
                          {cat.is_active ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>

                      {/* Aksi inline — icon buttons */}
                      <td data-label="Aksi" className="w-px whitespace-nowrap px-6 py-4 text-center">
                        <div className="inline-flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(cat)}
                            disabled={isToggling}
                            aria-label={`Edit kategori ${cat.name}`}
                            title="Edit"
                            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-warm-gray-dark transition-colors hover:bg-mocha/10 hover:text-mocha focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <PencilIcon className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => requestToggleActive(cat)}
                            disabled={isToggling}
                            aria-label={`${cat.is_active ? "Nonaktifkan" : "Aktifkan"} kategori ${cat.name}`}
                            title={cat.is_active ? "Nonaktifkan" : "Aktifkan"}
                            className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:cursor-not-allowed disabled:opacity-40 ${isInactive
                              ? "text-success hover:bg-success/10"
                              : "text-warm-gray-dark hover:bg-error/10 hover:text-error"
                              }`}
                          >
                            <PowerIcon className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer kecil: jumlah hasil */}
        {!isLoading && filteredCategories.length > 0 && (
          <div className="border-t border-beige/70 bg-ivory/30 px-5 py-3 text-xs text-warm-gray-dark sm:px-6">
            Menampilkan <span className="font-semibold text-espresso">{filteredCategories.length}</span> dari{" "}
            <span className="font-semibold text-espresso">{categories.length}</span> kategori
          </div>
        )}
      </div>

      {/* ============ MODAL TAMBAH / EDIT ============ */}
      <dialog
        ref={dialogRef}
        aria-labelledby="category-dialog-title"
        onCancel={(e) => {
          if (isSubmitting) e.preventDefault();
        }}
        className="m-auto w-[min(100%-2rem,32rem)] rounded-2xl border border-beige bg-white p-0 text-espresso shadow-2xl backdrop:bg-espresso/40 backdrop:backdrop-blur-sm"
      >
        <div className="flex items-start justify-between gap-4 border-b border-beige/70 px-6 pb-4 pt-5">
          <div>
            <h2 id="category-dialog-title" className="text-lg font-bold text-espresso">
              {editingCategory ? "Edit Kategori" : "Tambah Kategori"}
            </h2>
            <p className="mt-0.5 text-xs text-warm-gray-dark">
              {editingCategory
                ? "Perbarui informasi kategori produk."
                : "Buat kategori baru untuk mengelompokkan produk kue."}
            </p>
          </div>
          <button
            type="button"
            onClick={closeModal}
            disabled={isSubmitting}
            aria-label="Tutup dialog"
            className="-mr-2 -mt-1 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-warm-gray hover:bg-ivory hover:text-espresso disabled:opacity-40"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 px-6 py-5">
          {formSubmitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-error/30 bg-error/[0.06] px-4 py-3 text-sm text-espresso"
            >
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-error" />
              <span>{formSubmitError}</span>
            </div>
          )}

          <TextField
            inputRef={nameInputRef}
            id="category-name"
            name="name"
            type="text"
            label="Nama Kategori"
            placeholder="Contoh: Signature Cake"
            required
            autoFocus
            value={formName}
            onChange={(e) => {
              setFormName(e.target.value);
              if (formErrors.name) setFormErrors((prev) => ({ ...prev, name: undefined }));
            }}
            error={formErrors.name}
            disabled={isSubmitting}
          />

          <div>
            <label htmlFor="category-description" className="mb-2 flex items-center justify-between text-sm font-medium text-espresso">
              <span>Deskripsi <span className="font-normal text-warm-gray">(opsional)</span></span>
              <span className="text-[11px] font-normal tabular-nums text-warm-gray">
                {formDescription.length}/300
              </span>
            </label>
            <textarea
              id="category-description"
              name="description"
              rows={3}
              placeholder="Deskripsi singkat kategori…"
              value={formDescription}
              onChange={(e) => {
                setFormDescription(e.target.value);
                if (formErrors.description) {
                  setFormErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              disabled={isSubmitting}
              aria-invalid={formErrors.description ? true : undefined}
              className={`w-full resize-none rounded-xl border bg-ivory/40 px-4 py-3 text-base text-espresso outline-none transition placeholder:text-warm-gray sm:text-[15px] ${formErrors.description
                ? "border-error focus:ring-4 focus:ring-error/15"
                : "border-beige hover:border-gold/70 focus:border-mocha focus:ring-4 focus:ring-gold/20"
                }`}
            />
            {formErrors.description && (
              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-error">
                <AlertIcon className="h-4 w-4 shrink-0" />
                {formErrors.description}
              </p>
            )}
          </div>

          {/* Toggle switch untuk status aktif */}
          <div className="flex items-start justify-between gap-4 rounded-xl border border-beige/70 bg-ivory/40 px-4 py-3">
            <div>
              <label htmlFor="category-active" className="cursor-pointer text-sm font-medium text-espresso">
                Aktifkan kategori
              </label>
              <p className="mt-0.5 text-xs text-warm-gray-dark">
                Kategori aktif akan tampil di katalog customer.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              id="category-active"
              aria-checked={formActive}
              onClick={() => setFormActive((v) => !v)}
              disabled={isSubmitting}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/30 disabled:opacity-50 ${formActive ? "bg-mocha" : "bg-beige"
                }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${formActive ? "translate-x-6" : "translate-x-1"
                  }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-beige/70 pt-4">
            <button
              type="button"
              onClick={closeModal}
              disabled={isSubmitting}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-beige bg-white px-4 py-2 text-sm font-semibold text-espresso transition-colors hover:bg-ivory disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-mocha px-5 py-2 text-sm font-semibold text-ivory transition-colors hover:bg-mocha-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Menyimpan…" : editingCategory ? "Simpan Perubahan" : "Simpan"}
            </button>
          </div>
        </form>
      </dialog>

      {/* ============ DIALOG KONFIRMASI NONAKTIFKAN ============ */}
      <dialog
        ref={confirmDialogRef}
        aria-labelledby="confirm-dialog-title"
        onCancel={() => {
          setConfirmTarget(null);
        }}
        className="m-auto w-[min(100%-2rem,26rem)] rounded-2xl border border-beige bg-white p-0 text-espresso shadow-2xl backdrop:bg-espresso/40 backdrop:backdrop-blur-sm"
      >
        <div className="px-6 pb-4 pt-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-warning/15 text-warning">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
              <path d="M12 9v4M12 17h.01" />
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
            </svg>
          </div>
          <h2 id="confirm-dialog-title" className="mt-3 text-base font-bold text-espresso">
            Nonaktifkan kategori?
          </h2>
          <p className="mt-1 text-sm text-warm-gray-dark">
            Kategori{" "}
            <span className="font-semibold text-espresso">
              &ldquo;{confirmTarget?.name}&rdquo;
            </span>{" "}
            tidak akan tampil di katalog customer. Anda dapat mengaktifkannya kembali kapan saja.
          </p>
        </div>
        <div className="flex items-center justify-end gap-2.5 border-t border-beige/70 px-6 py-4">
          <button
            type="button"
            onClick={() => {
              setConfirmTarget(null);
              confirmDialogRef.current?.close();
            }}
            disabled={togglingId !== null}
            className="inline-flex min-h-10 cursor-pointer items-center rounded-xl border border-beige bg-white px-4 py-2 text-sm font-semibold text-espresso hover:bg-ivory disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => confirmTarget && void handleToggleActive(confirmTarget)}
            disabled={togglingId !== null}
            className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-error px-4 py-2 text-sm font-semibold text-white hover:bg-error/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {togglingId !== null ? "Memproses…" : "Ya, Nonaktifkan"}
          </button>
        </div>
      </dialog>
    </section>
  );
}