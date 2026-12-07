// =============================================================
// DETAIL PRODUK CUSTOMER — PRD §10.1, §6.1, §6.2, §7.1, & §16.4
// REDESIGN: Modern Luxury Patisserie (hanya tampilan, logika tidak diubah)
// =============================================================
//
// Menampilkan:
// - Galeri foto produk (foto besar + thumbnail)
// - Deskripsi, kategori, dan daftar varian aktif (ukuran, rasa, stok)
// - Pilihan jenis pemesanan: Ready Stock vs Pre-order
//   (Pre-order tetap bisa dipilih meski Ready Stock tersedia — PRD §6.2)
// - Transparansi Total Harga, DP 50%, dan Sisa Pelunasan
// =============================================================

import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toApiError } from "../../api/api-client";
import { getActiveProductByIdApi } from "../../api/product-api";
import { AlertIcon } from "../../components/Icons";
import { useAuth } from "../../context/AuthContext";
import type { Product, ProductVariant } from "../../types/product";
import { formatRupiah, getCategoryName } from "../../utils/product-helpers";

type OrderTypeChoice = "ready_stock" | "preorder";

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [orderType, setOrderType] = useState<OrderTypeChoice>("ready_stock");
  const [quantity, setQuantity] = useState(1);
  const [bookingNotice, setBookingNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    const loadDetail = async () => {
      try {
        const { data } = await getActiveProductByIdApi(id);
        if (cancelled) return;

        const loaded = data.data ?? null;
        setProduct(loaded);
        setLoadError(null);

        if (loaded) {
          const images = loaded.product_images ?? [];
          const primary = images.find((img) => img.is_primary) ?? images[0];
          setSelectedImageUrl(primary?.image_url ?? null);

          const variants = loaded.product_variants ?? [];
          const firstWithStock =
            variants.find((v) => v.stock_quantity > 0) ?? variants[0];
          if (firstWithStock) {
            setSelectedVariantId(firstWithStock.id);
            if (firstWithStock.stock_quantity <= 0 && loaded.is_preorder_available) {
              setOrderType("preorder");
            } else {
              setOrderType("ready_stock");
            }
          }
        }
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

    void loadDetail();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const variants = useMemo(() => product?.product_variants ?? [], [product]);
  const images = useMemo(() => product?.product_images ?? [], [product]);

  const selectedVariant: ProductVariant | null = useMemo(
    () => variants.find((v) => v.id === selectedVariantId) ?? variants[0] ?? null,
    [variants, selectedVariantId]
  );

  const readyStockAvailable = (selectedVariant?.stock_quantity ?? 0) > 0;
  const canOrderReadyStock = readyStockAvailable;
  const canOrderPreorder = Boolean(product?.is_preorder_available);

  const unitPrice =
    Number(product?.base_price ?? 0) +
    Number(selectedVariant?.additional_price ?? 0);
  const totalAmount = unitPrice * quantity;
  const dpAmount = Math.round(totalAmount * 0.5);
  const remainingAmount = totalAmount - dpAmount;

  const handleSelectVariant = (variant: ProductVariant) => {
    setSelectedVariantId(variant.id);
    setBookingNotice(null);
    if (orderType === "ready_stock") {
      if (variant.stock_quantity <= 0 && product?.is_preorder_available) {
        setOrderType("preorder");
        setQuantity(1);
      } else if (variant.stock_quantity > 0 && quantity > variant.stock_quantity) {
        setQuantity(variant.stock_quantity);
      }
    }
  };

  const handleSelectOrderType = (nextType: OrderTypeChoice) => {
    setOrderType(nextType);
    setBookingNotice(null);
    if (nextType === "ready_stock" && selectedVariant) {
      const maxStock = Math.max(1, selectedVariant.stock_quantity);
      if (quantity > maxStock) setQuantity(maxStock);
    }
  };

  const handleContinueBooking = () => {
    if (!product || !selectedVariant) return;
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    if (user && user.role !== "customer") {
      setBookingNotice(
        "Akun Owner/Cashier tidak dapat membuat pesanan customer. Silakan masuk menggunakan akun Customer."
      );
      return;
    }

    if (orderType === "ready_stock" && !canOrderReadyStock) {
      return;
    }

    const params = new URLSearchParams({
      productId: product.id,
      variantId: selectedVariant.id,
      orderType,
      qty: String(quantity),
    });

    navigate(`/booking?${params.toString()}`, {
      state: {
        productId: product.id,
        variantId: selectedVariant.id,
        orderType,
        quantity,
      },
    });
  };

  // ---------------- Loading ----------------
  if (isLoading) {
    return (
      <div
        className="grid gap-10 lg:grid-cols-[1.05fr_1fr]"
        role="status"
        aria-label="Memuat detail produk"
      >
        <div className="space-y-3">
          <div className="aspect-[5/6] animate-pulse rounded-3xl bg-beige/60" />
          <div className="grid grid-cols-5 gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="aspect-square animate-pulse rounded-2xl bg-beige/60" />
            ))}
          </div>
        </div>
        <div className="space-y-5">
          <div className="h-5 w-24 animate-pulse rounded-full bg-beige/60" />
          <div className="h-10 w-3/4 animate-pulse rounded-xl bg-beige/60" />
          <div className="h-24 animate-pulse rounded-2xl bg-beige/60" />
          <div className="h-40 animate-pulse rounded-2xl bg-beige/60" />
          <div className="h-64 animate-pulse rounded-3xl bg-beige/60" />
        </div>
      </div>
    );
  }

  // ---------------- Error / tidak ditemukan ----------------
  if (loadError || !product) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-beige bg-white p-10 text-center shadow-xs">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-error/10">
          <AlertIcon className="h-7 w-7 text-error" />
        </div>
        <h1 className="mt-5 text-xl font-semibold text-espresso">
          Produk tidak ditemukan
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-warm-gray-dark">
          {loadError || "Produk mungkin sudah dinonaktifkan atau dihapus."}
        </p>
        <Link
          to="/catalog"
          className="mt-7 inline-flex min-h-11 items-center justify-center rounded-xl bg-mocha px-6 py-2.5 text-sm font-semibold text-ivory transition-colors hover:bg-mocha-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mocha"
        >
          Kembali ke katalog
        </Link>
      </div>
    );
  }

  const maxReadyQty = selectedVariant?.stock_quantity ?? 0;
  const isOrderBlocked =
    !selectedVariant ||
    (orderType === "ready_stock" && !canOrderReadyStock) ||
    (orderType === "preorder" && !canOrderPreorder);

  const ctaLabel = !isAuthenticated
    ? "Masuk untuk memesan"
    : isOrderBlocked
      ? "Pemesanan tidak tersedia"
      : "Lanjut ke pemesanan";

  const stockBadge =
    selectedVariant && selectedVariant.stock_quantity > 0
      ? { text: `Ready ${selectedVariant.stock_quantity} pcs`, dot: "bg-success" }
      : canOrderPreorder
        ? { text: "Tersedia via Pre-order", dot: "bg-gold" }
        : { text: "Stok habis", dot: "bg-error" };

  const ctaClass =
    "flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-mocha px-6 py-3 text-sm font-semibold text-ivory shadow-sm transition-colors hover:bg-mocha-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mocha disabled:cursor-not-allowed disabled:opacity-50 transition active:scale-95 duration-300";

  const breadcrumb = (
    <nav aria-label="Breadcrumb" className="text-sm text-warm-gray-dark">
      <ol className="flex flex-wrap items-center gap-2">
        <li>
          <Link to="/" className="transition-colors hover:text-mocha">
            Beranda
          </Link>
        </li>
        <li aria-hidden="true" className="text-gold">/</li>
        <li>
          <Link to="/catalog" className="transition-colors hover:text-mocha">
            Katalog
          </Link>
        </li>
        <li aria-hidden="true" className="text-gold">/</li>
        <li aria-current="page" className="font-medium text-espresso">
          {product.name}
        </li>
      </ol>
    </nav>
  );

  return (
    <div className="pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <div className="mb-6 lg:hidden">{breadcrumb}</div>

      <div className="grid gap-8 lg:h-[calc(100dvh-11rem)] lg:min-h-[480px] lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:overflow-hidden">
        {/* ============ GALERI FOTO ============ */}
        <div className="flex flex-col gap-3 lg:h-full lg:min-h-0 lg:p-1">
          <div className="relative overflow-hidden rounded-3xl bg-beige/50 lg:min-h-0 lg:flex-1">
            {selectedImageUrl ? (
              <img
                src={selectedImageUrl}
                alt={product.name}
                className="block aspect-[5/6] w-full object-cover lg:absolute lg:inset-0 lg:aspect-auto lg:h-full"
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex aspect-[5/6] w-full items-center justify-center text-sm font-medium text-warm-gray-dark lg:absolute lg:inset-0 lg:aspect-auto lg:h-full"
              >
                Belum ada foto produk
              </div>
            )}

            <span className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-espresso shadow-sm backdrop-blur">
              <span className={`h-2 w-2 rounded-full ${stockBadge.dot}`} aria-hidden="true" />
              {stockBadge.text}
            </span>
          </div>

          {images.length > 1 && (
            <div className="grid grid-cols-5 gap-3">
              {images.map((img, idx) => {
                const isSelected = img.image_url === selectedImageUrl;
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedImageUrl(img.image_url)}
                    aria-pressed={isSelected}
                    aria-label={`Lihat foto ${idx + 1} untuk ${product.name}`}
                    className={`cursor-pointer overflow-hidden rounded-2xl ring-2 ring-offset-2 ring-offset-ivory transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mocha ${isSelected
                      ? "ring-mocha"
                      : "opacity-70 ring-transparent hover:opacity-100"
                      }`}
                  >
                    <img
                      src={img.image_url}
                      alt=""
                      className="block aspect-square w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ============ INFORMASI & PEMESANAN ============ */}
        <div className="space-y-8 lg:h-full lg:overflow-y-auto lg:pb-6 lg:pl-1 lg:pr-4 [scrollbar-width:thin] [scrollbar-color:#B99A70_transparent]">
          <div className="hidden lg:block">{breadcrumb}</div>
          {/* Judul & harga */}
          <header>
            <span className="inline-flex rounded-full bg-beige/70 px-3.5 py-1 text-xs font-semibold text-mocha">
              {getCategoryName(product)}
            </span>
            <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight text-espresso sm:text-4xl">
              {product.name}
            </h1>
            <p className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-semibold text-mocha">
                {formatRupiah(unitPrice)}
              </span>
              <span className="text-sm text-warm-gray-dark">per pcs</span>
            </p>
            <p className="mt-4 max-w-prose text-[15px] leading-relaxed text-warm-gray-dark">
              {product.description ||
                "Kue buatan patisserie segar dengan bahan premium pilihan."}
            </p>
          </header>

          <hr className="border-beige" />

          {/* Pilihan Varian */}
          <fieldset className="space-y-3">
            <legend className="text-base font-semibold text-espresso">
              Pilih varian
            </legend>
            {variants.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-beige bg-white/60 px-4 py-4 text-sm text-warm-gray-dark">
                Produk ini belum memiliki varian yang tersedia.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {variants.map((v) => {
                  const inStock = v.stock_quantity > 0;
                  return (
                    <label key={v.id} className="relative block cursor-pointer">
                      <input
                        type="radio"
                        name="variant"
                        checked={selectedVariant?.id === v.id}
                        onChange={() => handleSelectVariant(v)}
                        className="peer sr-only"
                      />
                      <div className="h-full rounded-2xl border border-beige bg-white p-4 transition peer-checked:border-mocha peer-checked:shadow-[0_0_0_1px_#604632] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-mocha hover:border-gold">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-semibold text-espresso">
                            {v.variant_name}
                          </p>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${inStock
                              ? "bg-success/10 text-success"
                              : "bg-beige/70 text-warm-gray-dark"
                              }`}
                          >
                            {inStock ? `Ready ${v.stock_quantity}` : "Stok habis"}
                          </span>
                        </div>
                        {(v.size || v.flavor) && (
                          <p className="mt-1 text-sm text-warm-gray-dark">
                            {[v.size, v.flavor].filter(Boolean).join(" · ")}
                          </p>
                        )}
                        <p className="mt-3 text-sm font-semibold text-mocha">
                          {v.additional_price > 0
                            ? `+${formatRupiah(Number(v.additional_price))}`
                            : "Harga dasar"}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>

          {/* Jenis Pemesanan (PRD §6.1 & §6.2) */}
          <fieldset className="space-y-3">
            <legend className="text-base font-semibold text-espresso">
              Jenis pemesanan
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    value: "ready_stock" as const,
                    title: "Ready Stock",
                    enabled: canOrderReadyStock,
                    desc: canOrderReadyStock
                      ? `Tersedia ${maxReadyQty} pcs dari stok toko`
                      : "Stok fisik sedang habis",
                  },
                  {
                    value: "preorder" as const,
                    title: "Pre-order",
                    enabled: canOrderPreorder,
                    desc: canOrderPreorder
                      ? "Disiapkan sesuai tanggal & kapasitas produksi"
                      : "Tidak tersedia untuk produk ini",
                  },
                ]
              ).map((opt) => (
                <label
                  key={opt.value}
                  className={`relative block ${opt.enabled ? "cursor-pointer" : "cursor-not-allowed opacity-55"
                    }`}
                >
                  <input
                    type="radio"
                    name="orderType"
                    disabled={!opt.enabled}
                    checked={orderType === opt.value}
                    onChange={() => handleSelectOrderType(opt.value)}
                    className="peer sr-only"
                  />
                  <div
                    className={`flex h-full items-start gap-3 rounded-2xl border border-beige p-4 transition peer-checked:border-mocha peer-checked:bg-mocha/[0.04] peer-checked:shadow-[0_0_0_1px_#604632] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-mocha ${opt.enabled ? "bg-white hover:border-gold" : "bg-beige/40"
                      }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${orderType === opt.value
                        ? "border-mocha"
                        : "border-warm-gray"
                        }`}
                    >
                      {orderType === opt.value && (
                        <span className="h-2.5 w-2.5 rounded-full bg-mocha" />
                      )}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-espresso">{opt.title}</p>
                      <p className="mt-0.5 text-sm leading-snug text-warm-gray-dark">
                        {opt.desc}
                      </p>
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </fieldset>

          {/* Jumlah & Ringkasan DP 50% (PRD §7.1 & §16.4) */}
          <section
            aria-label="Ringkasan harga"
            className="rounded-3xl border border-beige bg-white p-5 shadow-[0_8px_30px_-12px_rgba(96,70,50,0.18)] sm:p-6"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-espresso">Jumlah pesanan</p>
                {orderType === "ready_stock" && maxReadyQty > 0 && (
                  <p className="mt-0.5 text-xs text-warm-gray-dark">
                    Maksimal {maxReadyQty} pcs
                  </p>
                )}
              </div>
              <div className="flex items-center rounded-full border border-beige bg-ivory p-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  aria-label="Kurangi jumlah pesanan"
                  className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-lg font-semibold text-espresso transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-mocha disabled:cursor-not-allowed disabled:opacity-40"
                >
                  −
                </button>
                <span
                  aria-live="polite"
                  className="min-w-12 text-center text-base font-semibold text-espresso"
                >
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) =>
                      orderType === "ready_stock" && maxReadyQty > 0
                        ? Math.min(maxReadyQty, q + 1)
                        : q + 1
                    )
                  }
                  disabled={orderType === "ready_stock" && quantity >= maxReadyQty}
                  aria-label="Tambah jumlah pesanan"
                  className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-lg font-semibold text-espresso transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-mocha disabled:cursor-not-allowed disabled:opacity-40"
                >
                  +
                </button>
              </div>
            </div>

            <div className="mt-5 border-t border-beige">
              <dl className="mt-4 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <dt>
                    <span className="block text-sm font-medium text-espresso">
                      DP wajib (50%)
                    </span>
                    <span className="block text-xs text-warm-gray-dark">
                      Dibayar saat memesan
                    </span>
                  </dt>
                  <dd className="text-lg font-semibold text-mocha">
                    {formatRupiah(dpAmount)}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <dt>
                    <span className="block text-sm font-medium text-espresso">
                      Pelunasan
                    </span>
                    <span className="block text-xs text-warm-gray-dark">
                      Dibayar saat pengambilan
                    </span>
                  </dt>
                  <dd className="text-lg font-semibold text-espresso">
                    {formatRupiah(remainingAmount)}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt>
                    <span className="block text-sm font-medium text-espresso">Total Harga</span>
                    <span className="block text-xs text-warm-gray-dark">
                      Total Harga Keseluruhan
                    </span>
                  </dt>
                  <dd className="text-lg font-semibold text-espresso">
                    {formatRupiah(totalAmount)}
                  </dd>
                </div>
              </dl>
            </div>

            {bookingNotice && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm leading-snug text-espresso"
              >
                <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
                <span>{bookingNotice}</span>
              </div>
            )}

            {/* CTA desktop (di mobile memakai bar bawah) */}
            <button
              type="button"
              onClick={handleContinueBooking}
              disabled={isOrderBlocked}
              className={`${ctaClass} mt-5 hidden lg:flex`}
            >
              {ctaLabel}
            </button>
          </section>
        </div>
      </div>

      {/* ============ BAR PEMESANAN MOBILE ============ */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-beige bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-4">
          <div className="min-w-0">
            <p className="text-xs text-warm-gray-dark">DP 50% dibayar sekarang</p>
            <p className="truncate text-lg font-semibold text-mocha">
              {formatRupiah(dpAmount)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleContinueBooking}
            disabled={isOrderBlocked}
            className={`${ctaClass} flex-1`}
          >
            {ctaLabel}
          </button>
        </div>
      </div>
    </div>
  );
}