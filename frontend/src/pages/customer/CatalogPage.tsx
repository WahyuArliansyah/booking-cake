// =============================================================
// KATALOG PRODUK CUSTOMER — PRD §10.1, §18, & §23.8
// =============================================================
//
// Menampilkan seluruh produk aktif beserta filter kategori,
// pencarian nama produk, harga dasar, dan ketersediaan stok.
// Produk nonaktif tidak ditampilkan (difilter oleh backend).
// =============================================================

import { useEffect, useMemo, useState } from "react";
import { toApiError } from "../../api/api-client";
import { getActiveCategoriesApi } from "../../api/category-api";
import { getActiveProductsApi } from "../../api/product-api";
import ProductCard from "../../components/customer/ProductCard";
import { AlertIcon } from "../../components/Icons";
import type { Category } from "../../types/category";
import type { Product } from "../../types/product";

export default function CatalogPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [selectedCategoryId, setSelectedCategoryId] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadCatalog = async () => {
      try {
        const [prodRes, catRes] = await Promise.all([
          getActiveProductsApi(),
          getActiveCategoriesApi(),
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

    void loadCatalog();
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
      if (selectedCategoryId !== "all" && p.category_id !== selectedCategoryId) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategoryId, searchQuery]);

  return (
    <section className="space-y-6">
      {/* Header Katalog */}
      <header className="rounded-2xl border border-beige bg-white p-6 shadow-xs sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-mocha">
          Modern Luxury Patisserie
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-espresso sm:text-3xl">
          Katalog Produk
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-warm-gray-dark">
          Pilih kue favorit Anda untuk pemesanan Ready Stock maupun Pre-order. Klik produk
          untuk melihat detail varian, stok tersedia, dan perhitungan DP 50%.
        </p>

        {/* Pencarian & Filter Kategori */}
        <div className="mt-6 flex flex-col gap-4">
          <search className="w-full sm:max-w-sm">
            <label htmlFor="catalog-search" className="sr-only">
              Cari produk kue
            </label>
            <input
              id="catalog-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau deskripsi kue..."
              className="h-11 w-full rounded-xl border border-beige bg-ivory/40 px-4 text-sm text-espresso outline-none placeholder:text-warm-gray focus:border-mocha focus:ring-4 focus:ring-gold/25"
            />
          </search>

          <div
            role="group"
            aria-label="Filter kategori produk"
            className="flex flex-wrap gap-2"
          >
            <button
              type="button"
              onClick={() => setSelectedCategoryId("all")}
              aria-pressed={selectedCategoryId === "all"}
              className={`min-h-9 cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${selectedCategoryId === "all"
                  ? "border-mocha bg-mocha text-ivory"
                  : "border-beige bg-ivory/60 text-espresso hover:border-gold hover:bg-ivory"
                }`}
            >
              Semua Kategori
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                aria-pressed={selectedCategoryId === cat.id}
                className={`min-h-9 cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${selectedCategoryId === cat.id
                    ? "border-mocha bg-mocha text-ivory"
                    : "border-beige bg-ivory/60 text-espresso hover:border-gold hover:bg-ivory"
                  }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Error State */}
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

      {/* Loading / Empty / Grid Produk */}
      {isLoading ? (
        <div
          className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5"
          role="status"
          aria-label="Memuat katalog produk"
        >
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div
              key={item}
              className="aspect-[3/5] animate-pulse rounded-xl bg-beige/55"
            />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-beige bg-white px-6 py-14 text-center">
          <p className="text-base font-semibold text-espresso">
            {products.length === 0
              ? "Belum ada produk tersedia"
              : "Produk tidak ditemukan"}
          </p>
          <p className="mt-1 text-sm text-warm-gray-dark">
            {products.length === 0
              ? "Silakan cek kembali nanti saat katalog telah diperbarui."
              : "Coba ubah kata kunci pencarian atau pilih kategori lain."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}