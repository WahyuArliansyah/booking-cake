// =============================================================
// MANAJEMEN PRODUK & STOK (OWNER) — PRD §10.3 & §13.3–§13.5
// REDESIGN — Tampilan saja, logic tidak berubah
// =============================================================

import { useEffect, useMemo, useRef, useState } from "react";
import { toApiError } from "../../api/api-client";
import { getManageCategoriesApi } from "../../api/category-api";
import { getManageProductsApi, updateProductApi } from "../../api/product-api";
import { AlertIcon, CheckCircleIcon } from "../../components/Icons";
import ProductDetailDialog from "../../components/owner/ProductDetailDialog";
import ProductFormDialog from "../../components/owner/ProductFormDialog";
import type { Category } from "../../types/category";
import type { Product } from "../../types/product";

type StatusFilter = "all" | "active" | "inactive";

const STOCK_LOW_THRESHOLD = 10;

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

// --- Ikon inline ---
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
function LayersIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="m12 2 9 5-9 5-9-5 9-5Z" />
      <path d="m3 12 9 5 9-5" />
      <path d="m3 17 9 5 9-5" />
    </svg>
  );
}
function CakePlaceholderIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 6v3" />
      <path d="M12 2a1 1 0 0 1 1 1v1a1 1 0 1 1-2 0V3a1 1 0 0 1 1-1Z" />
      <path d="M4 21v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6" />
      <path d="M4 15c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0" />
      <path d="M4 21h16" />
    </svg>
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

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [detailProductId, setDetailProductId] = useState<string | null>(null);

  // State baru: konfirmasi nonaktifkan
  const [confirmTarget, setConfirmTarget] = useState<Product | null>(null);
  const confirmDialogRef = useRef<HTMLDialogElement>(null);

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
        if (!cancelled) setLoadError(toApiError(error).message);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void loadInitial();
    return () => { cancelled = true; };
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

  const requestToggleActive = (product: Product) => {
    if (togglingId) return;
    if (product.is_active) {
      setConfirmTarget(product);
      confirmDialogRef.current?.showModal();
      return;
    }
    void handleToggleActive(product);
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
      if (data.data) handleProductUpdated(data.data);
      setFeedbackMessage(
        `Produk "${product.name}" ${!product.is_active ? "diaktifkan" : "dinonaktifkan"}.`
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
      {/* ============ HEADER ============ */}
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
            Manajemen Produk &amp; Stok
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-warm-gray-dark">
            Kelola produk kue, varian, stok fisik Ready Stock, opsi Pre-order, dan foto katalog.
          </p>
        </div>

        <button
          type="button"
          onClick={() => { setEditingProduct(null); setFormOpen(true); }}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-sm transition-all hover:bg-mocha-dark hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/30 active:scale-[0.98]"
        >
          <PlusIcon className="h-4 w-4" />
          Tambah Produk
        </button>
      </header>

      {/* ============ FEEDBACK & ERROR ============ */}
      {feedbackMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-success/25 bg-success/[0.06] px-4 py-2.5 text-sm text-espresso"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircleIcon className="h-4 w-4 shrink-0 text-success" />
            <span>{feedbackMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMessage(null)}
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
            <AlertIcon className="h-4 w-4 shrink-0 text-error" />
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

      {/* ============ CARD UTAMA ============ */}
      <div className="overflow-hidden rounded-2xl border border-beige/80 bg-white shadow-[0_1px_2px_rgba(48,37,31,0.04)]">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-beige/70 bg-ivory/40 px-5 py-4 lg:flex-row lg:items-center lg:justify-between lg:px-6">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <search className="relative w-full sm:w-64">
              <label htmlFor="product-search" className="sr-only">Cari produk</label>
              <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-warm-gray" />
              <input
                id="product-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama produk…"
                className="h-10 w-full rounded-lg border border-beige bg-white pl-10 pr-4 text-sm text-espresso outline-none placeholder:text-warm-gray focus:border-mocha focus:ring-4 focus:ring-gold/20"
              />
            </search>

            <div className="relative">
              <label htmlFor="product-category-filter" className="sr-only">Filter kategori</label>
              <select
                id="product-category-filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-10 w-full cursor-pointer appearance-none rounded-lg border border-beige bg-white pl-3.5 pr-9 text-sm text-espresso outline-none transition-colors hover:border-gold/70 focus:border-mocha focus:ring-4 focus:ring-gold/20 sm:w-52"
              >
                <option value="all">Semua Kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-warm-gray" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </div>
          </div>

          <div role="tablist" aria-label="Filter status produk" className="inline-flex items-center gap-0.5 self-start rounded-lg border border-beige bg-white p-0.5">
            {([
              { value: "all", label: "Semua" },
              { value: "active", label: "Aktif" },
              { value: "inactive", label: "Nonaktif" },
            ] as const).map((opt) => {
              const isActive = statusFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setStatusFilter(opt.value)}
                  className={`min-h-9 cursor-pointer rounded-md px-3.5 text-xs font-semibold transition-all ${isActive ? "bg-mocha text-ivory shadow-sm" : "text-warm-gray-dark hover:bg-ivory hover:text-espresso"}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Konten */}
        {isLoading ? (
          <div className="space-y-2.5 p-5 sm:p-6" role="status" aria-label="Memuat daftar produk">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-20 animate-pulse rounded-xl bg-ivory/70" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ivory text-mocha/60">
              <CakePlaceholderIcon className="h-5 w-5" />
            </div>
            <p className="mt-4 text-base font-semibold text-espresso">
              {products.length === 0 ? "Belum ada produk" : "Produk tidak ditemukan"}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-warm-gray-dark">
              {products.length === 0
                ? "Tambahkan produk kue pertama Anda lalu atur varian, stok, dan fotonya."
                : "Coba ubah kata kunci pencarian atau filter kategori/status."}
            </p>
            {products.length === 0 && (
              <button
                type="button"
                onClick={() => { setEditingProduct(null); setFormOpen(true); }}
                className="mt-5 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-mocha px-4 py-2 text-sm font-semibold text-ivory hover:bg-mocha-dark"
              >
                <PlusIcon className="h-4 w-4" />
                Tambah Produk Pertama
              </button>
            )}
          </div>
        ) : (
          <>
            {/* ===== DESKTOP TABLE ===== */}
            <div className="hidden lg:block">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Daftar produk dan stok Ready Stock Booking Cake</caption>
                <thead>
                  <tr className="border-b border-beige/70 bg-white text-[11px] font-semibold uppercase tracking-[0.06em] text-warm-gray">
                    <th scope="col" className="px-6 py-3">Produk</th>
                    <th scope="col" className="px-4 py-3">Harga Dasar</th>
                    <th scope="col" className="px-4 py-3">Stok Ready</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="w-px whitespace-nowrap px-6 py-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-beige/60">
                  {filteredProducts.map((product) => {
                    const thumb = getPrimaryImageUrl(product);
                    const totalStock = getTotalReadyStock(product);
                    const variantCount = (product.product_variants ?? []).length;
                    const isToggling = togglingId === product.id;
                    const isInactive = !product.is_active;
                    return (
                      <tr key={product.id} className={`group transition-colors ${isInactive ? "bg-ivory/30" : "hover:bg-ivory/50"}`}>
                        {/* Produk */}
                        <th scope="row" className="px-6 py-4 text-left">
                          <div className="flex items-center gap-3.5">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt=""
                                aria-hidden="true"
                                className="h-14 w-14 shrink-0 rounded-xl border border-beige object-cover"
                              />
                            ) : (
                              <div aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-xl border border-beige bg-ivory text-warm-gray">
                                <CakePlaceholderIcon className="h-5 w-5" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className={`truncate font-semibold ${isInactive ? "text-warm-gray-dark" : "text-espresso"}`}>
                                {product.name}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center rounded-md bg-ivory px-1.5 py-0.5 text-[11px] font-medium text-warm-gray-dark">
                                  {getCategoryName(product)}
                                </span>
                                {product.is_preorder_available ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-info/10 px-1.5 py-0.5 text-[11px] font-semibold text-info">
                                    <span className="h-1 w-1 rounded-full bg-info" />
                                    Pre-order
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-beige/60 px-1.5 py-0.5 text-[11px] font-semibold text-warm-gray-dark">
                                    Ready saja
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </th>

                        {/* Harga */}
                        <td className="whitespace-nowrap px-4 py-4 font-medium text-espresso">
                          {formatRupiah(Number(product.base_price))}
                        </td>

                        {/* Stok */}
                        <td className="whitespace-nowrap px-4 py-4">
                          <StockBadge total={totalStock} variants={variantCount} />
                        </td>

                        {/* Status */}
                        <td className="whitespace-nowrap px-4 py-4">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${isInactive ? "bg-beige/60 text-warm-gray-dark" : "bg-success/10 text-success"}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${isInactive ? "bg-warm-gray" : "bg-success"}`} />
                            {product.is_active ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>

                        {/* Aksi */}
                        <td className="w-px whitespace-nowrap px-6 py-4 text-center">
                          <div className="inline-flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => setDetailProductId(product.id)}
                              disabled={isToggling}
                              aria-label={`Kelola varian & foto ${product.name}`}
                              title="Varian & Foto"
                              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-mocha transition-colors hover:bg-mocha/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:opacity-40"
                            >
                              <LayersIcon className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => { setEditingProduct(product); setFormOpen(true); }}
                              disabled={isToggling}
                              aria-label={`Edit produk ${product.name}`}
                              title="Edit"
                              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-warm-gray-dark transition-colors hover:bg-mocha/10 hover:text-mocha focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:opacity-40"
                            >
                              <PencilIcon className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => requestToggleActive(product)}
                              disabled={isToggling}
                              aria-label={`${product.is_active ? "Nonaktifkan" : "Aktifkan"} produk ${product.name}`}
                              title={product.is_active ? "Nonaktifkan" : "Aktifkan"}
                              className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:opacity-40 ${isInactive ? "text-success hover:bg-success/10" : "text-warm-gray-dark hover:bg-error/10 hover:text-error"}`}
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

            {/* ===== MOBILE CARD LIST ===== */}
            <ul className="divide-y divide-beige/60 lg:hidden">
              {filteredProducts.map((product) => {
                const thumb = getPrimaryImageUrl(product);
                const totalStock = getTotalReadyStock(product);
                const variantCount = (product.product_variants ?? []).length;
                const isToggling = togglingId === product.id;
                const isInactive = !product.is_active;
                return (
                  <li key={product.id} className={`p-4 ${isInactive ? "bg-ivory/30" : ""}`}>
                    <div className="flex items-start gap-3">
                      {thumb ? (
                        <img src={thumb} alt="" aria-hidden="true" className="h-16 w-16 shrink-0 rounded-xl border border-beige object-cover" />
                      ) : (
                        <div aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-xl border border-beige bg-ivory text-warm-gray">
                          <CakePlaceholderIcon className="h-5 w-5" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className={`truncate font-semibold ${isInactive ? "text-warm-gray-dark" : "text-espresso"}`}>{product.name}</p>
                          <span className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${isInactive ? "bg-beige/60 text-warm-gray-dark" : "bg-success/10 text-success"}`}>
                            <span className={`h-1 w-1 rounded-full ${isInactive ? "bg-warm-gray" : "bg-success"}`} />
                            {product.is_active ? "Aktif" : "Nonaktif"}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center rounded-md bg-ivory px-1.5 py-0.5 text-[11px] font-medium text-warm-gray-dark">{getCategoryName(product)}</span>
                          {product.is_preorder_available && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-info/10 px-1.5 py-0.5 text-[11px] font-semibold text-info">
                              <span className="h-1 w-1 rounded-full bg-info" />Pre-order
                            </span>
                          )}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between gap-3">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm font-semibold text-espresso">{formatRupiah(Number(product.base_price))}</span>
                            <StockBadge total={totalStock} variants={variantCount} />
                          </div>
                          <div className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => setDetailProductId(product.id)} disabled={isToggling} aria-label={`Kelola varian & foto ${product.name}`} className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-mocha hover:bg-mocha/10 disabled:opacity-40">
                              <LayersIcon className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => { setEditingProduct(product); setFormOpen(true); }} disabled={isToggling} aria-label={`Edit produk ${product.name}`} className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-warm-gray-dark hover:bg-mocha/10 hover:text-mocha disabled:opacity-40">
                              <PencilIcon className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => requestToggleActive(product)} disabled={isToggling} aria-label={`${product.is_active ? "Nonaktifkan" : "Aktifkan"} produk ${product.name}`} className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg disabled:opacity-40 ${isInactive ? "text-success hover:bg-success/10" : "text-warm-gray-dark hover:bg-error/10 hover:text-error"}`}>
                              <PowerIcon className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Footer count */}
            <div className="border-t border-beige/70 bg-ivory/30 px-5 py-3 text-xs text-warm-gray-dark sm:px-6">
              Menampilkan <span className="font-semibold text-espresso">{filteredProducts.length}</span> dari{" "}
              <span className="font-semibold text-espresso">{products.length}</span> produk
            </div>
          </>
        )}
      </div>

      {/* Modal Form */}
      <ProductFormDialog
        open={formOpen}
        editingProduct={editingProduct}
        categories={categories}
        onClose={() => setFormOpen(false)}
        onSaved={handleProductSaved}
      />

      {/* Modal Detail */}
      <ProductDetailDialog
        product={detailProduct}
        onClose={() => setDetailProductId(null)}
        onProductChanged={handleProductUpdated}
      />

      {/* Confirm dialog nonaktifkan */}
      <dialog
        ref={confirmDialogRef}
        aria-labelledby="confirm-product-dialog-title"
        onCancel={() => setConfirmTarget(null)}
        className="m-auto w-[min(100%-2rem,26rem)] rounded-2xl border border-beige bg-white p-0 text-espresso shadow-2xl backdrop:bg-espresso/40 backdrop:backdrop-blur-sm"
      >
        <div className="px-6 pb-4 pt-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-warning/15 text-warning">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
              <path d="M12 9v4M12 17h.01" />
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
            </svg>
          </div>
          <h2 id="confirm-product-dialog-title" className="mt-3 text-base font-bold text-espresso">
            Nonaktifkan produk?
          </h2>
          <p className="mt-1 text-sm text-warm-gray-dark">
            Produk <span className="font-semibold text-espresso">&ldquo;{confirmTarget?.name}&rdquo;</span>{" "}
            tidak akan tampil di katalog customer. Anda dapat mengaktifkannya kembali kapan saja.
          </p>
        </div>
        <div className="flex items-center justify-end gap-2.5 border-t border-beige/70 px-6 py-4">
          <button type="button" onClick={() => { setConfirmTarget(null); confirmDialogRef.current?.close(); }} disabled={togglingId !== null} className="inline-flex min-h-10 cursor-pointer items-center rounded-xl border border-beige bg-white px-4 py-2 text-sm font-semibold text-espresso hover:bg-ivory disabled:opacity-50">
            Batal
          </button>
          <button type="button" onClick={() => confirmTarget && void handleToggleActive(confirmTarget)} disabled={togglingId !== null} className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-error px-4 py-2 text-sm font-semibold text-white hover:bg-error/90 disabled:cursor-not-allowed disabled:opacity-60">
            {togglingId !== null ? "Memproses…" : "Ya, Nonaktifkan"}
          </button>
        </div>
      </dialog>
    </section>
  );
}

// ============ SUB-COMPONENTS ============

function StockBadge({ total, variants }: { total: number; variants: number }) {
  if (total === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-error/10 px-2.5 py-1 text-[11px] font-semibold text-error">
        <span className="h-1.5 w-1.5 rounded-full bg-error" />
        Habis
        <span className="font-normal text-error/70">· {variants} varian</span>
      </span>
    );
  }
  if (total < STOCK_LOW_THRESHOLD) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-2.5 py-1 text-[11px] font-semibold text-warning">
        <span className="h-1.5 w-1.5 rounded-full bg-warning" />
        {total} pcs
        <span className="font-normal opacity-70">· {variants} varian</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <span className="font-semibold text-espresso tabular-nums">{total} pcs</span>
      <span className="text-xs text-warm-gray">· {variants} varian</span>
    </span>
  );
}