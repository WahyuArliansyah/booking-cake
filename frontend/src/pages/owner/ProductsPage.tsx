// =============================================================
// MANAJEMEN PRODUK & STOK (OWNER) — PRD §10.3 & §13.3–§13.5
// =============================================================
//
// Halaman ini digunakan Owner untuk:
// - Melihat daftar produk beserta kategori, harga dasar, stok Ready Stock,
//   status Pre-order, dan foto utama
// - Mencari serta memfilter produk berdasarkan kategori & status aktif
// - Menambah, mengedit, dan mengaktifkan/menonaktifkan produk
// - Membuka panel Varian & Foto untuk mengatur stok Ready Stock dan gambar
// =============================================================

import { useEffect, useMemo, useState } from "react";
import { toApiError } from "../../api/api-client";
import { getManageCategoriesApi } from "../../api/category-api";
import { getManageProductsApi, updateProductApi } from "../../api/product-api";
import { AlertIcon, CheckCircleIcon } from "../../components/Icons";
import ProductDetailDialog from "../../components/owner/ProductDetailDialog";
import ProductFormDialog from "../../components/owner/ProductFormDialog";
import type { Category } from "../../types/category";
import type { Product } from "../../types/product";

type StatusFilter = "all" | "active" | "inactive";

const formatRupiah = (val: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val);

function getCategoryName(product: Product): string {
  if (!product.categories) return "—";
  const cat = Array.isArray(product.categories)
    ? product.categories[0]
    : product.categories;
  return cat?.name ?? "—";
}

function getPrimaryImageUrl(product: Product): string | null {
  const images = product.product_images ?? [];
  if (images.length === 0) return null;
  return (images.find((img) => img.is_primary) ?? images[0]).image_url;
}

function getTotalReadyStock(product: Product): number {
  return (product.product_variants ?? []).reduce(
    (sum, v) => sum + (v.is_active ? v.stock_quantity : 0),
    0
  );
}

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Modal Form Produk (Tambah/Edit)
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Modal Detail (Varian, Stok & Foto)
  const [detailProductId, setDetailProductId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadInitial = async () => {
      try {
        const [prodRes, catRes] = await Promise.all([
          getManageProductsApi(),
          getManageCategoriesApi(),
        ]);
        if (cancelled) return;
        setProducts(prodRes.data.data ?? []);
        setCategories(catRes.data.data ?? []);
        setLoadError(null);
      } catch (error) {
        if (!cancelled) {
          setLoadError(toApiError(error).message);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const retryLoad = () => {
    setIsLoading(true);
    setLoadError(null);
    setReloadTick((t) => t + 1);
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (statusFilter === "active" && !p.is_active) return false;
      if (statusFilter === "inactive" && p.is_active) return false;
      if (categoryFilter !== "all" && p.category_id !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        getCategoryName(p).toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, categoryFilter, statusFilter]);

  const detailProduct = useMemo(
    () => products.find((p) => p.id === detailProductId) ?? null,
    [products, detailProductId]
  );

  const handleProductSaved = (saved: Product, message: string) => {
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      if (exists) return prev.map((p) => (p.id === saved.id ? saved : p));
      return [saved, ...prev];
    });
    setFeedbackMessage(message);
  };

  const handleProductUpdated = (updated: Product) => {
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleToggleActive = async (product: Product) => {
    if (togglingId) return;
    setTogglingId(product.id);
    setFeedbackMessage(null);
    setLoadError(null);

    try {
      const { data } = await updateProductApi(product.id, {
        is_active: !product.is_active,
      });
      if (data.data) {
        handleProductUpdated(data.data);
      }
      setFeedbackMessage(
        `Produk "${product.name}" ${!product.is_active ? "diaktifkan" : "dinonaktifkan"}.`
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
            Master Data
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-espresso">
            Manajemen Produk &amp; Stok
          </h1>
          <p className="mt-1 text-sm text-warm-gray-dark">
            Kelola produk kue, varian, stok fisik Ready Stock, opsi Pre-order, dan foto katalog.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingProduct(null);
            setFormOpen(true);
          }}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-xs transition-colors hover:bg-mocha-dark"
        >
          + Tambah Produk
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
            onClick={retryLoad}
            className="cursor-pointer rounded-lg border border-error/30 bg-white px-3 py-1.5 text-xs font-semibold text-error hover:bg-error/10"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Pencarian, Filter & Daftar Produk */}
      <div className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <search className="w-full sm:w-64">
              <label htmlFor="product-search" className="sr-only">
                Cari produk
              </label>
              <input
                id="product-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama produk..."
                className="h-11 w-full rounded-xl border border-beige bg-ivory/40 px-4 text-sm text-espresso outline-none placeholder:text-warm-gray focus:border-mocha focus:ring-4 focus:ring-gold/25"
              />
            </search>

            <div>
              <label htmlFor="product-category-filter" className="sr-only">
                Filter kategori
              </label>
              <select
                id="product-category-filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-11 w-full rounded-xl border border-beige bg-ivory/40 px-3.5 text-sm text-espresso outline-none focus:border-mocha sm:w-48"
              >
                <option value="all">Semua Kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5 self-start rounded-xl border border-beige bg-ivory/50 p-1">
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

        {/* Loading / Empty / Table */}
        {isLoading ? (
          <div className="mt-6 space-y-3" role="status" aria-label="Memuat daftar produk">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-16 animate-pulse rounded-xl border border-beige bg-ivory/60"
              />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-beige bg-ivory/40 px-6 py-12 text-center">
            <p className="text-base font-semibold text-espresso">
              {products.length === 0 ? "Belum ada produk" : "Produk tidak ditemukan"}
            </p>
            <p className="mt-1 text-sm text-warm-gray-dark">
              {products.length === 0
                ? "Tambahkan produk kue pertama Anda lalu atur varian, stok, dan fotonya."
                : "Coba ubah kata kunci pencarian atau filter kategori/status."}
            </p>
            {products.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setFormOpen(true);
                }}
                className="mt-4 inline-flex min-h-10 cursor-pointer items-center rounded-xl bg-mocha px-4 py-2 text-sm font-semibold text-ivory hover:bg-mocha-dark"
              >
                + Tambah Produk Pertama
              </button>
            )}
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="products-table-caption"
            className="mt-5 max-w-full overflow-x-auto rounded-xl border border-beige"
          >
            <table className="w-full border-separate border-spacing-0 text-left text-sm">
              <caption id="products-table-caption" className="sr-only">
                Daftar produk dan stok Ready Stock Booking Cake
              </caption>
              <thead>
                <tr className="bg-ivory text-xs font-semibold uppercase tracking-wider text-warm-gray-dark">
                  <th
                    scope="col"
                    className="sticky left-0 z-20 min-w-48 border-r border-b border-beige bg-ivory px-4 py-3 shadow-[4px_0_8px_-4px_rgba(48,37,31,0.1)] lg:static lg:min-w-0 lg:border-r-0 lg:shadow-none"
                  >
                    Produk
                  </th>
                  <th scope="col" className="whitespace-nowrap border-b border-beige px-4 py-3">
                    Harga Dasar
                  </th>
                  <th scope="col" className="whitespace-nowrap border-b border-beige px-4 py-3">
                    Stok Ready
                  </th>
                  <th scope="col" className="whitespace-nowrap border-b border-beige px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="whitespace-nowrap border-b border-beige px-4 py-3 text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((product) => {
                  const thumb = getPrimaryImageUrl(product);
                  const totalStock = getTotalReadyStock(product);
                  const variantCount = (product.product_variants ?? []).length;
                  const isToggling = togglingId === product.id;

                  return (
                    <tr key={product.id} className="group hover:bg-ivory/40">
                      <th
                        scope="row"
                        className="sticky left-0 z-10 min-w-48 border-r border-b border-beige/80 bg-white px-4 py-3.5 font-semibold text-espresso shadow-[4px_0_8px_-4px_rgba(48,37,31,0.1)] group-hover:bg-ivory/40 lg:static lg:min-w-0 lg:border-r-0 lg:shadow-none"
                      >
                        <div className="flex items-center gap-3">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt=""
                              aria-hidden="true"
                              className="h-11 w-11 shrink-0 rounded-xl border border-beige object-cover"
                            />
                          ) : (
                            <div
                              aria-hidden="true"
                              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-beige bg-ivory text-xs font-semibold text-warm-gray"
                            >
                              Foto
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-espresso">{product.name}</p>
                            <p className="text-xs font-normal text-warm-gray-dark">
                              {getCategoryName(product)} ·{" "}
                              {product.is_preorder_available ? "Bisa Pre-order" : "Ready Stock saja"}
                            </p>
                          </div>
                        </div>
                      </th>
                      <td className="whitespace-nowrap border-b border-beige/80 px-4 py-3.5 font-medium text-espresso">
                        {formatRupiah(Number(product.base_price))}
                      </td>
                      <td className="whitespace-nowrap border-b border-beige/80 px-4 py-3.5 text-warm-gray-dark">
                        <span className="font-semibold text-espresso">{totalStock} pcs</span>{" "}
                        <span className="text-xs">({variantCount} varian)</span>
                      </td>
                      <td className="whitespace-nowrap border-b border-beige/80 px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${product.is_active
                              ? "bg-success/15 text-success"
                              : "bg-beige text-warm-gray-dark"
                            }`}
                        >
                          {product.is_active ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap border-b border-beige/80 px-4 py-3.5 text-right">
                        <select
                          aria-label={`Pilih aksi untuk ${product.name}`}
                          value=""
                          disabled={isToggling}
                          onChange={(e) => {
                            const action = e.target.value;
                            if (action === "variants") {
                              setDetailProductId(product.id);
                            } else if (action === "edit") {
                              setEditingProduct(product);
                              setFormOpen(true);
                            } else if (action === "toggle") {
                              void handleToggleActive(product);
                            }
                          }}
                          className="min-h-9 cursor-pointer rounded-lg border border-beige bg-white px-3 py-1.5 text-xs font-semibold text-espresso outline-none transition-colors hover:border-gold focus:border-mocha focus:ring-2 focus:ring-gold/30 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="">
                            {isToggling ? "Menyimpan..." : "Pilih Aksi"}
                          </option>
                          <option value="variants">Varian &amp; Foto</option>
                          <option value="edit">Edit</option>
                          <option value="toggle">
                            {product.is_active ? "Nonaktifkan" : "Aktifkan"}
                          </option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Produk */}
      <ProductFormDialog
        open={formOpen}
        editingProduct={editingProduct}
        categories={categories}
        onClose={() => setFormOpen(false)}
        onSaved={handleProductSaved}
      />

      {/* Modal Kelola Varian, Stok Ready Stock & Foto Produk */}
      <ProductDetailDialog
        product={detailProduct}
        onClose={() => setDetailProductId(null)}
        onProductChanged={handleProductUpdated}
      />
    </section>
  );
}
