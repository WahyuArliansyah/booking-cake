// =============================================================
// MODAL FORM PRODUK (TAMBAH / EDIT PRODUK) — OWNER
// =============================================================

import { useEffect, useRef, useState, type FormEvent } from "react";
import { toApiError } from "../../api/api-client";
import { createProductApi, updateProductApi } from "../../api/product-api";
import { AlertIcon } from "../Icons";
import TextField from "../TextField";
import type { Category } from "../../types/category";
import type { Product } from "../../types/product";

interface ProductFormDialogProps {
  open: boolean;
  editingProduct: Product | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (product: Product, message: string) => void;
}

export default function ProductFormDialog({
  open,
  editingProduct,
  categories,
  onClose,
  onSaved,
}: ProductFormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [basePrice, setBasePrice] = useState("");
  const [description, setDescription] = useState("");
  const [isPreorderAvailable, setIsPreorderAvailable] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sinkronkan buka/tutup native <dialog> dan isi form saat dibuka
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (editingProduct) {
        setName(editingProduct.name);
        setCategoryId(editingProduct.category_id);
        setBasePrice(String(editingProduct.base_price));
        setDescription(editingProduct.description ?? "");
        setIsPreorderAvailable(editingProduct.is_preorder_available);
        setIsActive(editingProduct.is_active);
      } else {
        setName("");
        setCategoryId(categories.find((c) => c.is_active)?.id ?? categories[0]?.id ?? "");
        setBasePrice("");
        setDescription("");
        setIsPreorderAvailable(false);
        setIsActive(true);
      }
      setFieldErrors({});
      setSubmitError(null);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, editingProduct, categories]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedName = name.trim();
    const numericPrice = Number(basePrice);
    const errors: Record<string, string | undefined> = {};

    if (!categoryId) errors.category_id = "Pilih kategori produk.";
    if (trimmedName.length < 2) errors.name = "Nama produk minimal 2 karakter.";
    else if (trimmedName.length > 120) errors.name = "Nama produk maksimal 120 karakter.";

    if (basePrice.trim() === "" || Number.isNaN(numericPrice) || numericPrice < 0) {
      errors.base_price = "Harga dasar harus berupa angka 0 atau lebih.";
    }
    if (description.trim().length > 2000) {
      errors.description = "Deskripsi maksimal 2000 karakter.";
    }

    setFieldErrors(errors);
    setSubmitError(null);
    if (Object.keys(errors).length > 0) {
      if (errors.name) nameRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        category_id: categoryId,
        name: trimmedName,
        description: description.trim() || null,
        base_price: numericPrice,
        is_preorder_available: isPreorderAvailable,
        is_active: isActive,
      };

      if (editingProduct) {
        const { data } = await updateProductApi(editingProduct.id, payload);
        if (data.data) {
          onSaved(data.data, `Produk "${trimmedName}" berhasil diperbarui.`);
        }
      } else {
        const { data } = await createProductApi(payload);
        if (data.data) {
          onSaved(data.data, `Produk "${trimmedName}" berhasil ditambahkan.`);
        }
      }
      onClose();
    } catch (error) {
      const { message, fields } = toApiError(error);
      setFieldErrors(fields);
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="product-dialog-title"
      onCancel={(e) => {
        if (isSubmitting) e.preventDefault();
        else onClose();
      }}
      onClose={onClose}
      className="m-auto w-[min(100%-2rem,34rem)] rounded-2xl border border-beige bg-white p-0 text-espresso shadow-2xl"
    >
      <div className="border-b border-beige px-6 py-4">
        <h1 id="product-dialog-title" className="text-lg font-bold text-espresso">
          {editingProduct ? "Edit Produk" : "Tambah Produk Baru"}
        </h1>
        <p className="mt-0.5 text-xs text-warm-gray-dark">
          {editingProduct
            ? "Perbarui informasi dasar produk kue."
            : "Isi detail dasar produk. Setelah tersimpan, Anda dapat menambahkan varian, stok, dan foto."}
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4 p-6">
        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-error/30 bg-error/[0.06] px-4 py-3 text-sm text-espresso"
          >
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-error" />
            <span>{submitError}</span>
          </div>
        )}

        <TextField
          inputRef={nameRef}
          id="product-name"
          name="name"
          type="text"
          label="Nama Produk"
          placeholder="Contoh: Classic Belgian Chocolate Cake"
          required
          autoFocus
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
          }}
          error={fieldErrors.name}
          disabled={isSubmitting}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="product-category"
              className="mb-2 block text-sm font-medium text-espresso"
            >
              Kategori
            </label>
            <select
              id="product-category"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                if (fieldErrors.category_id) {
                  setFieldErrors((p) => ({ ...p, category_id: undefined }));
                }
              }}
              disabled={isSubmitting}
              aria-invalid={fieldErrors.category_id ? true : undefined}
              className="h-12 w-full rounded-xl border border-beige bg-ivory/40 px-3.5 text-base text-espresso outline-none transition focus:border-mocha focus:ring-4 focus:ring-gold/25 sm:text-[15px]"
            >
              {categories.length === 0 && <option value="">Belum ada kategori</option>}
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                  {!cat.is_active ? " (Nonaktif)" : ""}
                </option>
              ))}
            </select>
            {fieldErrors.category_id && (
              <p className="mt-1.5 text-sm text-error">{fieldErrors.category_id}</p>
            )}
          </div>

          <TextField
            id="product-base-price"
            name="base_price"
            type="number"
            min={0}
            step={500}
            inputMode="numeric"
            label="Harga Dasar (Rp)"
            placeholder="250000"
            required
            value={basePrice}
            onChange={(e) => {
              setBasePrice(e.target.value);
              if (fieldErrors.base_price) {
                setFieldErrors((p) => ({ ...p, base_price: undefined }));
              }
            }}
            error={fieldErrors.base_price}
            disabled={isSubmitting}
          />
        </div>

        <div>
          <label
            htmlFor="product-description"
            className="mb-2 block text-sm font-medium text-espresso"
          >
            Deskripsi (Opsional)
          </label>
          <textarea
            id="product-description"
            rows={3}
            placeholder="Ceritakan bahan, rasa, atau catatan penyajian kue..."
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (fieldErrors.description) {
                setFieldErrors((p) => ({ ...p, description: undefined }));
              }
            }}
            disabled={isSubmitting}
            className="w-full rounded-xl border border-beige bg-ivory/40 px-4 py-3 text-base text-espresso outline-none transition placeholder:text-warm-gray focus:border-mocha focus:ring-4 focus:ring-gold/25 sm:text-[15px]"
          />
          {fieldErrors.description && (
            <p className="mt-1.5 text-sm text-error">{fieldErrors.description}</p>
          )}
        </div>

        <div className="space-y-2.5 rounded-xl border border-beige bg-ivory/40 p-3.5">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-espresso">
            <input
              type="checkbox"
              checked={isPreorderAvailable}
              onChange={(e) => setIsPreorderAvailable(e.target.checked)}
              disabled={isSubmitting}
              className="h-4 w-4 rounded border-beige accent-mocha"
            />
            <span>Aktifkan pemesanan Pre-order untuk produk ini</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-espresso">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              disabled={isSubmitting}
              className="h-4 w-4 rounded border-beige accent-mocha"
            />
            <span>Produk aktif (tampil di katalog Customer)</span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-beige pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-beige bg-ivory px-4 py-2 text-sm font-semibold text-espresso hover:bg-beige disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSubmitting || categories.length === 0}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-mocha px-5 py-2 text-sm font-semibold text-ivory hover:bg-mocha-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Menyimpan..." : editingProduct ? "Simpan Perubahan" : "Simpan Produk"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
