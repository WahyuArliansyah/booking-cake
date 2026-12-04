// =============================================================
// DETAIL PRODUK CUSTOMER — PRD §10.1, §6.1, §6.2, §7.1, & §16.4
// =============================================================
//
// Menampilkan:
// - Galeri foto produk (foto besar + pilihan thumbnail)
// - Deskripsi, kategori, dan daftar varian aktif (ukuran, rasa, stok)
// - Pilihan jenis pemesanan: Ready Stock vs Pre-order
//   (Pre-order tetap bisa dipilih meski Ready Stock tersedia — PRD §6.2)
// - Transparansi perhitungan Total Harga, DP 50%, dan Sisa Pelunasan
// =============================================================

import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toApiError } from "../../api/api-client";
import { getActiveProductByIdApi } from "../../api/product-api";
import { AlertIcon, CheckCircleIcon } from "../../components/Icons";
import { useAuth } from "../../context/AuthContext";
import type { Product, ProductVariant } from "../../types/product";
import { formatRupiah, getCategoryName } from "../../utils/product-helpers";

type OrderTypeChoice = "ready_stock" | "preorder";

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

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

    if (orderType === "ready_stock" && !canOrderReadyStock) {
      return;
    }

    const typeLabel = orderType === "ready_stock" ? "Ready Stock" : "Pre-order";
    setBookingNotice(
      `Pilihan Anda (${product.name} · ${selectedVariant.variant_name}, ${quantity} pcs, ${typeLabel}, DP ${formatRupiah(dpAmount)}) siap dilanjutkan ke Form Booking pada Tahap 3 PRD.`
    );
  };

  if (isLoading) {
    return (
      <div className="grid gap-8 lg:grid-cols-2" role="status" aria-label="Memuat detail produk">
        <div className="aspect-[4/3] animate-pulse rounded-2xl border border-beige bg-white" />
        <div className="h-96 animate-pulse rounded-2xl border border-beige bg-white" />
      </div>
    );
  }

  if (loadError || !product) {
    return (
      <div className="rounded-2xl border border-beige bg-white p-8 text-center shadow-xs">
        <AlertIcon className="mx-auto h-10 w-10 text-error" />
        <h1 className="mt-4 text-xl font-bold text-espresso">
          Produk Tidak Ditemukan
        </h1>
        <p className="mt-2 text-sm text-warm-gray-dark">
          {loadError || "Produk mungkin sudah dinonaktifkan atau dihapus."}
        </p>
        <Link
          to="/catalog"
          className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory hover:bg-mocha-dark"
        >
          Kembali ke Katalog
        </Link>
      </div>
    );
  }

  const maxReadyQty = selectedVariant?.stock_quantity ?? 0;
  const isOrderBlocked =
    !selectedVariant ||
    (orderType === "ready_stock" && !canOrderReadyStock) ||
    (orderType === "preorder" && !canOrderPreorder);

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs font-medium text-warm-gray-dark">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link to="/" className="hover:text-mocha hover:underline">
              Beranda
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link to="/catalog" className="hover:text-mocha hover:underline">
              Katalog
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="font-semibold text-espresso">{product.name}</li>
        </ol>
      </nav>

      <div className="grid gap-8 rounded-3xl border border-beige bg-white p-5 shadow-xs sm:p-8 lg:grid-cols-2">
        {/* ============ GALERI FOTO ============ */}
        <div className="space-y-3">
          {selectedImageUrl ? (
            <img
              src={selectedImageUrl}
              alt={product.name}
              className="block aspect-[4/3] w-full rounded-2xl border border-beige bg-ivory object-cover"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex aspect-[4/3] w-full items-center justify-center rounded-2xl border border-beige bg-ivory text-sm font-medium text-warm-gray"
            >
              Belum ada foto produk
            </div>
          )}

          {images.length > 1 && (
            <div className="grid grid-cols-4 gap-2.5">
              {images.map((img, idx) => {
                const isSelected = img.image_url === selectedImageUrl;
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedImageUrl(img.image_url)}
                    aria-pressed={isSelected}
                    aria-label={`Lihat foto ${idx + 1} untuk ${product.name}`}
                    className={`cursor-pointer overflow-hidden rounded-xl border-2 transition-colors ${
                      isSelected ? "border-mocha" : "border-transparent hover:border-gold"
                    }`}
                  >
                    <img
                      src={img.image_url}
                      alt=""
                      className="block aspect-[4/3] w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ============ INFORMASI & PILIHAN PEMESANAN ============ */}
        <div className="space-y-6">
          <div>
            <span className="inline-flex rounded-md bg-ivory px-2.5 py-1 text-xs font-semibold text-mocha">
              {getCategoryName(product)}
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-espresso sm:text-3xl">
              {product.name}
            </h1>
            <p className="mt-2 text-xl font-bold text-mocha">
              {formatRupiah(unitPrice)}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-warm-gray-dark">
              {product.description || "Kue buatan patisserie segar dengan bahan premium pilihan."}
            </p>
          </div>

          {/* Pilihan Varian */}
          <fieldset className="space-y-2.5">
            <legend className="text-sm font-semibold text-espresso">
              Pilih Varian
            </legend>
            {variants.length === 0 ? (
              <p className="rounded-xl border border-dashed border-beige bg-ivory/50 px-4 py-3 text-xs text-warm-gray-dark">
                Produk ini belum memiliki varian yang tersedia.
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {variants.map((v) => {
                  const checked = selectedVariant?.id === v.id;
                  return (
                    <label
                      key={v.id}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border-2 bg-ivory/40 p-3.5 transition-colors ${
                        checked
                          ? "border-mocha bg-ivory"
                          : "border-transparent ring-1 ring-beige hover:ring-gold"
                      }`}
                    >
                      <input
                        type="radio"
                        name="variant"
                        checked={checked}
                        onChange={() => handleSelectVariant(v)}
                        className="mt-1 h-4 w-4 accent-mocha"
                      />
                      <div className="min-w-0 flex-1 text-xs">
                        <p className="text-sm font-semibold text-espresso">
                          {v.variant_name}
                        </p>
                        {(v.size || v.flavor) && (
                          <p className="mt-0.5 text-warm-gray-dark">
                            {[v.size, v.flavor].filter(Boolean).join(" · ")}
                          </p>
                        )}
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <span className="font-semibold text-mocha">
                            {v.additional_price > 0
                              ? `+${formatRupiah(Number(v.additional_price))}`
                              : "Harga dasar"}
                          </span>
                          <span
                            className={
                              v.stock_quantity > 0
                                ? "font-semibold text-success"
                                : "text-warm-gray"
                            }
                          >
                            {v.stock_quantity > 0
                              ? `Ready ${v.stock_quantity}`
                              : "Stok habis"}
                          </span>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>

          {/* Pilihan Jenis Pemesanan (Ready Stock vs Pre-order — PRD §6.1 & §6.2) */}
          <fieldset className="space-y-2.5">
            <legend className="text-sm font-semibold text-espresso">
              Jenis Pemesanan
            </legend>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label
                className={`flex items-start gap-2.5 rounded-xl border-2 p-3.5 transition-colors ${
                  !canOrderReadyStock
                    ? "cursor-not-allowed border-transparent bg-beige/40 opacity-60"
                    : orderType === "ready_stock"
                    ? "cursor-pointer border-mocha bg-ivory"
                    : "cursor-pointer border-transparent bg-ivory/40 ring-1 ring-beige hover:ring-gold"
                }`}
              >
                <input
                  type="radio"
                  name="orderType"
                  disabled={!canOrderReadyStock}
                  checked={orderType === "ready_stock"}
                  onChange={() => handleSelectOrderType("ready_stock")}
                  className="mt-1 h-4 w-4 accent-mocha"
                />
                <div className="text-xs">
                  <p className="text-sm font-semibold text-espresso">Ready Stock</p>
                  <p className="mt-0.5 text-warm-gray-dark">
                    {canOrderReadyStock
                      ? `Tersedia ${maxReadyQty} pcs dari stok toko`
                      : "Stok fisik sedang habis"}
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-2.5 rounded-xl border-2 p-3.5 transition-colors ${
                  !canOrderPreorder
                    ? "cursor-not-allowed border-transparent bg-beige/40 opacity-60"
                    : orderType === "preorder"
                    ? "cursor-pointer border-mocha bg-ivory"
                    : "cursor-pointer border-transparent bg-ivory/40 ring-1 ring-beige hover:ring-gold"
                }`}
              >
                <input
                  type="radio"
                  name="orderType"
                  disabled={!canOrderPreorder}
                  checked={orderType === "preorder"}
                  onChange={() => handleSelectOrderType("preorder")}
                  className="mt-1 h-4 w-4 accent-mocha"
                />
                <div className="text-xs">
                  <p className="text-sm font-semibold text-espresso">Pre-order</p>
                  <p className="mt-0.5 text-warm-gray-dark">
                    {canOrderPreorder
                      ? "Disiapkan sesuai tanggal & kapasitas produksi"
                      : "Tidak tersedia untuk produk ini"}
                  </p>
                </div>
              </label>
            </div>
          </fieldset>

          {/* Jumlah & Ringkasan DP 50% (PRD §7.1 & §16.4) */}
          <div className="space-y-4 rounded-2xl border border-beige bg-ivory/60 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-semibold text-espresso">Jumlah Pesanan</span>
              <div className="flex items-center rounded-xl border border-beige bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  aria-label="Kurangi jumlah pesanan"
                  className="grid h-10 w-10 cursor-pointer place-items-center text-base font-bold text-espresso hover:bg-ivory disabled:opacity-40"
                >
                  −
                </button>
                <span className="min-w-12 text-center text-sm font-bold text-espresso">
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
                  className="grid h-10 w-10 cursor-pointer place-items-center text-base font-bold text-espresso hover:bg-ivory disabled:opacity-40"
                >
                  +
                </button>
              </div>
            </div>

            <dl className="space-y-1.5 border-t border-beige pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-warm-gray-dark">Total Harga</dt>
                <dd className="font-semibold text-espresso">{formatRupiah(totalAmount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-semibold text-mocha">DP Wajib (50%)</dt>
                <dd className="font-bold text-mocha">{formatRupiah(dpAmount)}</dd>
              </div>
              <div className="flex justify-between text-xs">
                <dt className="text-warm-gray-dark">Pelunasan saat pengambilan</dt>
                <dd className="font-medium text-espresso">{formatRupiah(remainingAmount)}</dd>
              </div>
            </dl>
          </div>

          {bookingNotice && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-success/30 bg-success/[0.08] px-4 py-3 text-sm text-espresso"
            >
              <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-success" />
              <span>{bookingNotice}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleContinueBooking}
            disabled={isOrderBlocked}
            className="flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-mocha px-6 py-3 text-sm font-semibold text-ivory shadow-sm transition-colors hover:bg-mocha-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {!isAuthenticated
              ? "Masuk untuk Memesan"
              : isOrderBlocked
              ? "Stok / Pemesanan Tidak Tersedia"
              : "Lanjut ke Pemesanan"}
          </button>
        </div>
      </div>
    </div>
  );
}
