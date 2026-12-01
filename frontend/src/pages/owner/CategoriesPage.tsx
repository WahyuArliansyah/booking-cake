// =============================================================
// MANAJEMEN KATEGORI (OWNER) — PRD §10.3 & §13.2
// =============================================================
//
// Halaman ini digunakan Owner untuk:
// - Melihat daftar seluruh kategori kue (aktif & nonaktif)
// - Mencari dan memfilter kategori berdasarkan status
// - Menambah kategori baru
// - Mengubah nama/deskripsi atau mengaktifkan/menonaktifkan kategori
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

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // State modal <dialog> untuk Tambah / Edit Kategori
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formActive, setFormActive] = useState(true);
  const [formErrors, setFormErrors] = useState<{ name?: string; description?: string }>({});
  const [formSubmitError, setFormSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  // Filter daftar kategori berdasarkan pencarian & status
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

    if (trimmedName.length < 2) {
      errors.name = "Nama kategori minimal 2 karakter.";
    } else if (trimmedName.length > 60) {
      errors.name = "Nama kategori maksimal 60 karakter.";
    }

    if (trimmedDesc.length > 300) {
      errors.description = "Deskripsi maksimal 300 karakter.";
    }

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
        if (data.data) {
          setCategories((prev) => [data.data!, ...prev]);
        }
        setFeedbackMessage(`Kategori "${trimmedName}" berhasil ditambahkan.`);
      }

      dialogRef.current?.close();
    } catch (error) {
      const { message, fields } = toApiError(error);
      setFormErrors({
        name: fields.name,
        description: fields.description,
      });
      setFormSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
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
    }
  };

  return (
    <section className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-beige bg-white p-6 shadow-xs sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex rounded-full border border-gold/40 bg-ivory px-3 py-1 text-xs font-semibold text-mocha">
            Master Data · Owner
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-espresso">
            Manajemen Kategori
          </h1>
          <p className="mt-1 text-sm text-warm-gray-dark">
            Kelola kategori produk kue yang ditampilkan di katalog Booking Cake.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-xs transition-colors hover:bg-mocha-dark"
        >
          + Tambah Kategori
        </button>
      </div>

      {/* Pesan Sukses */}
      {feedbackMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-success/30 bg-success/[0.08] px-4 py-3 text-sm text-espresso"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircleIcon className="h-5 w-5 shrink-0 text-success" />
            <span>{feedbackMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMessage(null)}
            aria-label="Tutup pemberitahuan"
            className="cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-warm-gray-dark hover:bg-white/70 hover:text-espresso"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Pesan Error */}
      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error/30 bg-error/[0.07] px-4 py-3 text-sm text-espresso"
        >
          <div className="flex items-center gap-2.5">
            <AlertIcon className="h-5 w-5 shrink-0 text-error" />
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

      {/* Bar Pencarian & Filter Status */}
      <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <search className="w-full sm:max-w-xs">
            <label htmlFor="category-search" className="sr-only">
              Cari kategori
            </label>
            <input
              id="category-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau deskripsi..."
              className="h-11 w-full rounded-xl border border-beige bg-ivory/40 px-4 text-sm text-espresso outline-none placeholder:text-warm-gray focus:border-mocha focus:ring-4 focus:ring-gold/25"
            />
          </search>

          <div className="flex items-center gap-1.5 rounded-xl border border-beige bg-ivory/50 p-1">
            {(
              [
                { value: "all", label: "Semua" },
                { value: "active", label: "Aktif" },
                { value: "inactive", label: "Nonaktif" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                aria-pressed={statusFilter === opt.value}
                className={`min-h-9 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors ${statusFilter === opt.value
                  ? "bg-mocha text-ivory"
                  : "text-warm-gray-dark hover:bg-white hover:text-espresso"
                  }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Konten: Loading / Empty / Tabel */}
        {isLoading ? (
          <div className="mt-6 space-y-3" role="status" aria-label="Memuat daftar kategori">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-14 animate-pulse rounded-xl border border-beige bg-ivory/60"
              />
            ))}
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-beige bg-ivory/40 px-6 py-12 text-center">
            <p className="text-base font-semibold text-espresso">
              {categories.length === 0
                ? "Belum ada kategori"
                : "Kategori tidak ditemukan"}
            </p>
            <p className="mt-1 text-sm text-warm-gray-dark">
              {categories.length === 0
                ? "Tambahkan kategori pertama Anda agar produk bisa dikelompokkan."
                : "Coba ubah kata kunci pencarian atau filter status."}
            </p>
            {categories.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 inline-flex min-h-10 cursor-pointer items-center rounded-xl bg-mocha px-4 py-2 text-sm font-semibold text-ivory hover:bg-mocha-dark"
              >
                + Tambah Kategori Pertama
              </button>
            )}
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="categories-table-caption"
            className="responsive-table-wrapper mt-5"
          >
            <table className="responsive-table w-full border-collapse text-left text-sm">
              <caption id="categories-table-caption" className="sr-only">
                Daftar kategori produk Booking Cake
              </caption>
              <thead>
                <tr className="border-b border-beige bg-ivory/60 text-xs font-semibold uppercase tracking-wider text-warm-gray-dark">
                  <th scope="col" className="px-4 py-3">
                    Nama Kategori
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Deskripsi
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-beige/80">
                {filteredCategories.map((cat) => {
                  const isToggling = togglingId === cat.id;
                  return (
                    <tr key={cat.id} className="hover:bg-ivory/40">
                      <th scope="row" className="px-4 py-3.5 font-semibold text-espresso">
                        {cat.name}
                      </th>
                      <td data-label="Deskripsi" className="px-4 py-3.5 text-warm-gray-dark">
                        {cat.description || <span className="italic text-warm-gray">—</span>}
                      </td>
                      <td data-label="Status" className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${cat.is_active
                            ? "bg-success/15 text-success"
                            : "bg-beige text-warm-gray-dark"
                            }`}
                        >
                          {cat.is_active ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td data-label="Aksi" className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(cat)}
                            disabled={isToggling}
                            className="inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-beige bg-white px-3 py-1.5 text-xs font-semibold text-espresso transition-colors hover:bg-ivory disabled:opacity-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(cat)}
                            disabled={isToggling}
                            className={`inline-flex min-h-9 cursor-pointer items-center rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${cat.is_active
                              ? "border-warning/40 bg-warning/10 text-espresso hover:bg-warning/20"
                              : "border-success/40 bg-success/10 text-success hover:bg-success/20"
                              }`}
                          >
                            {isToggling
                              ? "Menyimpan..."
                              : cat.is_active
                                ? "Nonaktifkan"
                                : "Aktifkan"}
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
      </div>

      {/* Modal Tambah / Edit Kategori (menggunakan native <dialog>) */}
      <dialog
        ref={dialogRef}
        aria-labelledby="category-dialog-title"
        onCancel={(e) => {
          if (isSubmitting) e.preventDefault();
        }}
        className="m-auto w-[min(100%-2rem,30rem)] rounded-2xl border border-beige bg-white p-0 text-espresso shadow-2xl"
      >
        <div className="border-b border-beige px-6 py-4">
          <h1 id="category-dialog-title" className="text-lg font-bold text-espresso">
            {editingCategory ? "Edit Kategori" : "Tambah Kategori"}
          </h1>
          <p className="mt-0.5 text-xs text-warm-gray-dark">
            {editingCategory
              ? "Perbarui informasi kategori produk."
              : "Buat kategori baru untuk mengelompokkan produk kue."}
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 p-6">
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
            <label
              htmlFor="category-description"
              className="mb-2 block text-sm font-medium text-espresso"
            >
              Deskripsi (Opsional)
            </label>
            <textarea
              id="category-description"
              name="description"
              rows={3}
              placeholder="Deskripsi singkat kategori..."
              value={formDescription}
              onChange={(e) => {
                setFormDescription(e.target.value);
                if (formErrors.description) {
                  setFormErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              disabled={isSubmitting}
              aria-invalid={formErrors.description ? true : undefined}
              className={`w-full rounded-xl border bg-ivory/40 px-4 py-3 text-base text-espresso outline-none transition placeholder:text-warm-gray sm:text-[15px] ${formErrors.description
                ? "border-error focus:ring-4 focus:ring-error/15"
                : "border-beige hover:border-gold/70 focus:border-mocha focus:ring-4 focus:ring-gold/25"
                }`}
            />
            {formErrors.description && (
              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-error">
                <AlertIcon className="h-4 w-4 shrink-0" />
                {formErrors.description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <input
              id="category-active"
              type="checkbox"
              checked={formActive}
              onChange={(e) => setFormActive(e.target.checked)}
              disabled={isSubmitting}
              className="h-4 w-4 rounded border-beige accent-mocha"
            />
            <label htmlFor="category-active" className="text-sm font-medium text-espresso">
              Kategori aktif (tampil di katalog)
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-beige pt-4">
            <button
              type="button"
              onClick={closeModal}
              disabled={isSubmitting}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-beige bg-ivory px-4 py-2 text-sm font-semibold text-espresso transition-colors hover:bg-beige disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-mocha px-5 py-2 text-sm font-semibold text-ivory transition-colors hover:bg-mocha-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Menyimpan..." : editingCategory ? "Simpan Perubahan" : "Simpan"}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
