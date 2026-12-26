// =============================================================
// MODAL KELOLA VARIAN, STOK READY STOCK & FOTO PRODUK — OWNER
// =============================================================

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toApiError } from "../../api/api-client";
import {
  createVariantApi,
  deleteProductImageApi,
  setPrimaryProductImageApi,
  updateVariantApi,
  uploadProductImageApi,
} from "../../api/product-api";
import { AlertIcon, CheckCircleIcon } from "../Icons";
import type { Product, ProductImage, ProductVariant } from "../../types/product";

interface ProductDetailDialogProps {
  product: Product | null;
  onClose: () => void;
  onProductChanged: (updated: Product) => void;
}

const formatRupiah = (val: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val);

export default function ProductDetailDialog({
  product,
  onClose,
  onProductChanged,
}: ProductDetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // State form tambah/edit varian
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(null);
  const [variantName, setVariantName] = useState("");
  const [size, setSize] = useState("");
  const [flavor, setFlavor] = useState("");
  const [additionalPrice, setAdditionalPrice] = useState("0");
  const [stockQuantity, setStockQuantity] = useState("0");
  const [variantActive, setVariantActive] = useState(true);
  const [isSavingVariant, setIsSavingVariant] = useState(false);

  // State upload & aksi foto
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [busyImageId, setBusyImageId] = useState<string | null>(null);
  const [busyVariantId, setBusyVariantId] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (product) {
      setStatusMessage(null);
      setErrorMessage(null);
      resetVariantForm();
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [product]);

  function resetVariantForm() {
    setEditingVariant(null);
    setVariantName("");
    setSize("");
    setFlavor("");
    setAdditionalPrice("0");
    setStockQuantity("0");
    setVariantActive(true);
  }

  function startEditVariant(v: ProductVariant) {
    setEditingVariant(v);
    setVariantName(v.variant_name);
    setSize(v.size ?? "");
    setFlavor(v.flavor ?? "");
    setAdditionalPrice(String(v.additional_price));
    setStockQuantity(String(v.stock_quantity));
    setVariantActive(v.is_active);
    setErrorMessage(null);
  }

  const handleSaveVariant = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!product || isSavingVariant) return;

    const trimmedName = variantName.trim();
    const addPrice = Number(additionalPrice || "0");
    const stock = Number(stockQuantity || "0");

    if (!trimmedName) {
      setErrorMessage("Nama varian wajib diisi.");
      return;
    }
    if (Number.isNaN(addPrice) || addPrice < 0) {
      setErrorMessage("Tambahan harga tidak boleh negatif.");
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setErrorMessage("Stok Ready Stock harus bilangan bulat 0 atau lebih.");
      return;
    }

    setIsSavingVariant(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const payload = {
        variant_name: trimmedName,
        size: size.trim() || null,
        flavor: flavor.trim() || null,
        additional_price: addPrice,
        stock_quantity: stock,
        is_active: variantActive,
      };

      const existingVariants = product.product_variants ?? [];
      if (editingVariant) {
        const { data } = await updateVariantApi(product.id, editingVariant.id, payload);
        if (data.data) {
          onProductChanged({
            ...product,
            product_variants: existingVariants.map((item) =>
              item.id === editingVariant.id ? data.data! : item
            ),
          });
        }
        setStatusMessage(`Varian "${trimmedName}" berhasil diperbarui.`);
      } else {
        const { data } = await createVariantApi(product.id, payload);
        if (data.data) {
          onProductChanged({
            ...product,
            product_variants: [...existingVariants, data.data],
          });
        }
        setStatusMessage(`Varian "${trimmedName}" berhasil ditambahkan.`);
      }

      resetVariantForm();
    } catch (error) {
      setErrorMessage(toApiError(error).message);
    } finally {
      setIsSavingVariant(false);
    }
  };

  const handleQuickStock = async (variant: ProductVariant, delta: number) => {
    if (!product || busyVariantId) return;
    const nextStock = Math.max(0, variant.stock_quantity + delta);
    if (nextStock === variant.stock_quantity) return;

    setBusyVariantId(variant.id);
    setErrorMessage(null);
    try {
      const { data } = await updateVariantApi(product.id, variant.id, {
        stock_quantity: nextStock,
      });
      if (data.data) {
        onProductChanged({
          ...product,
          product_variants: (product.product_variants ?? []).map((item) =>
            item.id === variant.id ? data.data! : item
          ),
        });
      }
    } catch (error) {
      setErrorMessage(toApiError(error).message);
    } finally {
      setBusyVariantId(null);
    }
  };

  const handleUploadImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !product || isUploadingImage) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setErrorMessage("Format gambar harus JPG, PNG, atau WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("Ukuran gambar maksimal 5 MB.");
      return;
    }

    setIsUploadingImage(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const existingImages = product.product_images ?? [];
      const { data } = await uploadProductImageApi(
        product.id,
        file,
        existingImages.length === 0
      );
      if (data.data) {
        onProductChanged({
          ...product,
          product_images: [...existingImages, data.data],
        });
      }
      setStatusMessage("Foto produk berhasil diunggah.");
    } catch (error) {
      setErrorMessage(toApiError(error).message);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSetPrimary = async (image: ProductImage) => {
    if (!product || busyImageId || image.is_primary) return;
    setBusyImageId(image.id);
    setErrorMessage(null);
    try {
      await setPrimaryProductImageApi(product.id, image.id);
      onProductChanged({
        ...product,
        product_images: (product.product_images ?? []).map((img) => ({
          ...img,
          is_primary: img.id === image.id,
        })),
      });
      setStatusMessage("Foto utama diperbarui.");
    } catch (error) {
      setErrorMessage(toApiError(error).message);
    } finally {
      setBusyImageId(null);
    }
  };

  const handleDeleteImage = async (image: ProductImage) => {
    if (!product || busyImageId) return;
    setBusyImageId(image.id);
    setErrorMessage(null);
    try {
      await deleteProductImageApi(product.id, image.id);
      const remaining = (product.product_images ?? []).filter((img) => img.id !== image.id);
      if (image.is_primary && remaining.length > 0) {
        remaining[0] = { ...remaining[0], is_primary: true };
      }
      onProductChanged({
        ...product,
        product_images: remaining,
      });
      setStatusMessage("Foto produk dihapus.");
    } catch (error) {
      setErrorMessage(toApiError(error).message);
    } finally {
      setBusyImageId(null);
    }
  };

  const variants = product?.product_variants ?? [];
  const images = product?.product_images ?? [];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="product-detail-title"
      onClose={onClose}
      className="m-auto max-h-[90dvh] w-[min(100%-1.5rem,52rem)] overflow-y-auto rounded-2xl border border-beige bg-white p-0 text-espresso shadow-2xl"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-beige bg-white px-6 py-4">
        <div>
          <h1 id="product-detail-title" className="text-lg font-bold text-espresso">
            {product?.name ?? "Detail Produk"}
          </h1>
          <p className="text-xs text-warm-gray-dark">
            Kelola varian, stok Ready Stock, dan galeri foto produk
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-10 cursor-pointer items-center rounded-xl border border-beige bg-ivory px-4 py-1.5 text-sm font-semibold text-espresso hover:bg-beige"
        >
          Tutup
        </button>
      </div>

      <div className="space-y-7 p-6">
        {statusMessage && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-xl border border-success/30 bg-success/[0.08] px-4 py-3 text-sm text-espresso"
          >
            <CheckCircleIcon className="h-5 w-5 shrink-0 text-success" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-xl border border-error/30 bg-error/[0.07] px-4 py-3 text-sm text-espresso"
          >
            <AlertIcon className="h-5 w-5 shrink-0 text-error" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* ---------- Bagian 1: Varian & Stok Ready Stock ---------- */}
        <section className="space-y-4">
          <h2 className="text-base font-bold text-espresso">Varian &amp; Stok Ready Stock</h2>

          {variants.length === 0 ? (
            <p className="rounded-xl border border-dashed border-beige bg-ivory/40 px-4 py-5 text-center text-sm text-warm-gray-dark">
              Belum ada varian. Tambahkan minimal 1 varian untuk mengatur stok Ready Stock.
            </p>
          ) : (
            <div className="space-y-2.5">
              {variants.map((v) => {
                const isBusy = busyVariantId === v.id;
                return (
                  <div
                    key={v.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-beige bg-ivory/40 p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-espresso">{v.variant_name}</span>
                        {!v.is_active && (
                          <span className="rounded-full bg-beige px-2 py-0.5 text-[11px] font-semibold text-warm-gray-dark">
                            Nonaktif
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-warm-gray-dark">
                        {[v.size && `Ukuran: ${v.size}`, v.flavor && `Rasa: ${v.flavor}`]
                          .filter(Boolean)
                          .join(" · ") || "Tanpa detail ukuran/rasa"}{" "}
                        · Tambahan: {formatRupiah(Number(v.additional_price))}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center rounded-xl border border-beige bg-white">
                        <button
                          type="button"
                          onClick={() => handleQuickStock(v, -1)}
                          disabled={isBusy || v.stock_quantity <= 0}
                          aria-label={`Kurangi stok ${v.variant_name}`}
                          className="grid h-9 w-9 cursor-pointer place-items-center text-base font-bold text-espresso hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          −
                        </button>
                        <span className="min-w-14 px-2 text-center text-xs font-semibold text-espresso">
                          {v.stock_quantity} pcs
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQuickStock(v, 1)}
                          disabled={isBusy}
                          aria-label={`Tambah stok ${v.variant_name}`}
                          className="grid h-9 w-9 cursor-pointer place-items-center text-base font-bold text-espresso hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => startEditVariant(v)}
                        className="inline-flex min-h-9 cursor-pointer items-center rounded-xl border border-beige bg-white px-3 text-xs font-semibold text-espresso hover:bg-ivory"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Form Tambah / Edit Varian */}
          <form
            onSubmit={handleSaveVariant}
            className="space-y-3 rounded-xl border border-beige bg-ivory/30 p-4"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-espresso">
                {editingVariant ? `Edit Varian: ${editingVariant.variant_name}` : "Tambah Varian Baru"}
              </p>
              {editingVariant && (
                <button
                  type="button"
                  onClick={resetVariantForm}
                  className="cursor-pointer text-xs font-semibold text-mocha hover:underline"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="variant-name" className="mb-1 block text-xs font-medium text-espresso">
                  Nama Varian *
                </label>
                <input
                  id="variant-name"
                  type="text"
                  required
                  placeholder="Misal: Whole 20cm"
                  value={variantName}
                  onChange={(e) => setVariantName(e.target.value)}
                  className="h-10 w-full rounded-lg border border-beige bg-white px-3 text-sm text-espresso outline-none focus:border-mocha"
                />
              </div>
              <div>
                <label htmlFor="variant-size" className="mb-1 block text-xs font-medium text-espresso">
                  Ukuran (Opsional)
                </label>
                <input
                  id="variant-size"
                  type="text"
                  placeholder="Misal: 20 cm"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  className="h-10 w-full rounded-lg border border-beige bg-white px-3 text-sm text-espresso outline-none focus:border-mocha"
                />
              </div>
              <div>
                <label htmlFor="variant-flavor" className="mb-1 block text-xs font-medium text-espresso">
                  Rasa (Opsional)
                </label>
                <input
                  id="variant-flavor"
                  type="text"
                  placeholder="Misal: Dark Chocolate"
                  value={flavor}
                  onChange={(e) => setFlavor(e.target.value)}
                  className="h-10 w-full rounded-lg border border-beige bg-white px-3 text-sm text-espresso outline-none focus:border-mocha"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
              <div>
                <label htmlFor="variant-add-price" className="mb-1 block text-xs font-medium text-espresso">
                  Tambahan Harga (Rp)
                </label>
                <input
                  id="variant-add-price"
                  type="number"
                  min={0}
                  step={500}
                  value={additionalPrice}
                  onChange={(e) => setAdditionalPrice(e.target.value)}
                  className="h-10 w-full rounded-lg border border-beige bg-white px-3 text-sm text-espresso outline-none focus:border-mocha"
                />
              </div>
              <div>
                <label htmlFor="variant-stock" className="mb-1 block text-xs font-medium text-espresso">
                  Stok Ready Stock
                </label>
                <input
                  id="variant-stock"
                  type="number"
                  min={0}
                  step={1}
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                  className="h-10 w-full rounded-lg border border-beige bg-white px-3 text-sm text-espresso outline-none focus:border-mocha"
                />
              </div>
              <label className="flex h-10 cursor-pointer items-center gap-2 text-xs font-medium text-espresso">
                <input
                  type="checkbox"
                  checked={variantActive}
                  onChange={(e) => setVariantActive(e.target.checked)}
                  className="h-4 w-4 rounded border-beige accent-mocha"
                />
                <span>Varian aktif</span>
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSavingVariant}
                className="inline-flex min-h-10 cursor-pointer items-center rounded-xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory hover:bg-mocha-dark disabled:opacity-60"
              >
                {isSavingVariant
                  ? "Menyimpan..."
                  : editingVariant
                    ? "Simpan Perubahan Varian"
                    : "+ Tambah Varian"}
              </button>
            </div>
          </form>
        </section>

        {/* ---------- Bagian 2: Foto Produk (Supabase Storage) ---------- */}
        <section className="space-y-4 border-t border-beige pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-espresso">Foto Produk</h2>
              <p className="text-xs text-warm-gray-dark">
                Format JPG, PNG, atau WebP (maksimal 5 MB).
              </p>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleUploadImage}
                className="sr-only"
                id="product-image-upload"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingImage}
                className="inline-flex min-h-10 cursor-pointer items-center rounded-xl border border-mocha/30 bg-ivory px-4 py-2 text-xs font-semibold text-mocha hover:bg-beige disabled:opacity-50"
              >
                {isUploadingImage ? "Mengunggah..." : "+ Upload Foto"}
              </button>
            </div>
          </div>

          {images.length === 0 ? (
            <p className="rounded-xl border border-dashed border-beige bg-ivory/40 px-4 py-5 text-center text-sm text-warm-gray-dark">
              Belum ada foto untuk produk ini.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {images.map((img) => {
                const isBusy = busyImageId === img.id;
                return (
                  <div
                    key={img.id}
                    className="overflow-hidden rounded-xl border border-beige bg-ivory/30"
                  >
                    <div className="relative aspect-[4/3] bg-ivory">
                      <img
                        src={img.image_url}
                        alt={product?.name ?? "Foto produk"}
                        className="h-full w-full object-cover"
                      />
                      {img.is_primary && (
                        <span className="absolute top-2 left-2 rounded-full bg-mocha px-2.5 py-0.5 text-[11px] font-semibold text-ivory">
                          Utama
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-1.5 p-2.5">
                      {!img.is_primary ? (
                        <button
                          type="button"
                          onClick={() => handleSetPrimary(img)}
                          disabled={isBusy}
                          className="cursor-pointer text-xs font-semibold text-mocha hover:underline disabled:opacity-50"
                        >
                          Jadikan Utama
                        </button>
                      ) : (
                        <span className="text-xs text-warm-gray-dark">Foto Utama</span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteImage(img)}
                        disabled={isBusy}
                        className="cursor-pointer text-xs font-semibold text-error hover:underline disabled:opacity-50"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </dialog>
  );
}
