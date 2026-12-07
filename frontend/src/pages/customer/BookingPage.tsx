// =============================================================
// FORM BOOKING CUSTOMER (READY STOCK & PRE-ORDER)
// Sesuai PRD §6.1, §6.2, §7.1, §9, & §10.1
// =============================================================

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toApiError } from "../../api/api-client";
import { createStandardOrderApi } from "../../api/order-api";
import { getActiveProductsApi } from "../../api/product-api";
import { getAvailableSlotsApi } from "../../api/production-slot-api";
import { AlertIcon, ArrowLeftIcon, CheckCircleIcon } from "../../components/Icons";
import type { Product, ProductVariant } from "../../types/product";
import type { ProductionSlot } from "../../types/production-slot";
import { formatJam, formatTanggal } from "../../utils/order-helpers";
import { formatRupiah, getPrimaryImageUrl } from "../../utils/product-helpers";

interface InitialBookingSelection {
  productId?: string;
  variantId?: string;
  orderType?: "ready_stock" | "preorder";
  quantity?: number;
}

interface DraftBookingItem {
  key: string;
  product_id: string;
  variant_id: string;
  order_type: "ready_stock" | "preorder";
  quantity: number;
  item_notes: string;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function makeDraftKey(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function BookingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const errorBannerRef = useRef<HTMLDivElement>(null);

  const initialSelection: InitialBookingSelection = useMemo(() => {
    const state = (location.state as InitialBookingSelection | null) ?? {};
    const qtyParam = Number(searchParams.get("qty"));
    const typeParam = searchParams.get("orderType");
    return {
      productId: state.productId ?? searchParams.get("productId") ?? undefined,
      variantId: state.variantId ?? searchParams.get("variantId") ?? undefined,
      orderType:
        state.orderType ??
        (typeParam === "ready_stock" || typeParam === "preorder" ? typeParam : undefined),
      quantity:
        state.quantity ??
        (Number.isInteger(qtyParam) && qtyParam > 0 ? qtyParam : undefined),
    };
  }, [location.state, searchParams]);

  const [products, setProducts] = useState<Product[]>([]);
  const [slots, setSlots] = useState<ProductionSlot[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [items, setItems] = useState<DraftBookingItem[]>([]);
  const [scheduleMode, setScheduleMode] = useState<"slot" | "manual">("slot");
  const [selectedSlotId, setSelectedSlotId] = useState<string>("");
  const [pickupDate, setPickupDate] = useState<string>(getTodayDateString());
  const [pickupTime, setPickupTime] = useState<string>("10:00");
  const [notes, setNotes] = useState<string>("");

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const todayStr = useMemo(() => getTodayDateString(), []);

  useEffect(() => {
    let cancelled = false;

    const loadBookingData = async () => {
      try {
        const [prodRes, slotRes] = await Promise.all([
          getActiveProductsApi(),
          getAvailableSlotsApi({ from: todayStr }),
        ]);
        if (cancelled) return;

        const loadedProducts = (prodRes.data.data ?? []).filter(
          (p) => (p.product_variants ?? []).some((v) => v.is_active)
        );
        const loadedSlots = slotRes.data.data ?? [];

        setProducts(loadedProducts);
        setSlots(loadedSlots);
        setLoadError(null);

        // Siapkan item awal berdasarkan pilihan dari Detail Produk atau produk pertama
        if (loadedProducts.length > 0) {
          const targetProduct =
            loadedProducts.find((p) => p.id === initialSelection.productId) ??
            loadedProducts[0];
          const activeVariants = (targetProduct.product_variants ?? []).filter(
            (v) => v.is_active
          );
          const targetVariant =
            activeVariants.find((v) => v.id === initialSelection.variantId) ??
            activeVariants.find((v) => v.stock_quantity > 0) ??
            activeVariants[0];

          if (targetVariant) {
            let resolvedType: "ready_stock" | "preorder" =
              initialSelection.orderType ??
              (targetVariant.stock_quantity > 0
                ? "ready_stock"
                : targetProduct.is_preorder_available
                  ? "preorder"
                  : "ready_stock");

            if (resolvedType === "ready_stock" && targetVariant.stock_quantity <= 0 && targetProduct.is_preorder_available) {
              resolvedType = "preorder";
            }
            if (resolvedType === "preorder" && !targetProduct.is_preorder_available) {
              resolvedType = "ready_stock";
            }

            const rawQty = initialSelection.quantity ?? 1;
            const safeQty =
              resolvedType === "ready_stock" && targetVariant.stock_quantity > 0
                ? Math.min(rawQty, targetVariant.stock_quantity)
                : rawQty;

            setItems([
              {
                key: makeDraftKey(),
                product_id: targetProduct.id,
                variant_id: targetVariant.id,
                order_type: resolvedType,
                quantity: Math.max(1, safeQty),
                item_notes: "",
              },
            ]);
          }
        }

        const firstOpenSlot = loadedSlots.find((s) => s.remaining_capacity > 0);
        if (firstOpenSlot) {
          setSelectedSlotId(firstOpenSlot.id);
          setScheduleMode("slot");
        } else {
          setScheduleMode("manual");
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(toApiError(err).message);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadBookingData();
    return () => {
      cancelled = true;
    };
  }, [initialSelection, todayStr]);

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const enrichedItems = useMemo(() => {
    return items.map((item) => {
      const product = productMap.get(item.product_id) ?? null;
      const variants = (product?.product_variants ?? []).filter((v) => v.is_active);
      const variant: ProductVariant | null =
        variants.find((v) => v.id === item.variant_id) ?? variants[0] ?? null;
      const unitPrice =
        Number(product?.base_price ?? 0) + Number(variant?.additional_price ?? 0);
      const subtotal = unitPrice * item.quantity;
      return {
        ...item,
        product,
        variants,
        variant,
        unitPrice,
        subtotal,
      };
    });
  }, [items, productMap]);

  const totalPreorderQty = useMemo(
    () =>
      enrichedItems
        .filter((i) => i.order_type === "preorder")
        .reduce((sum, i) => sum + i.quantity, 0),
    [enrichedItems]
  );

  const hasPreorder = totalPreorderQty > 0;
  const effectiveScheduleMode = hasPreorder ? "slot" : scheduleMode;

  const subtotalAmount = useMemo(
    () => enrichedItems.reduce((sum, i) => sum + i.subtotal, 0),
    [enrichedItems]
  );
  const dpAmount = Math.round(subtotalAmount * 0.5);
  const remainingAmount = subtotalAmount - dpAmount;

  const readyStockQtyByVariant = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of enrichedItems) {
      if (item.order_type === "ready_stock" && item.variant) {
        map.set(item.variant.id, (map.get(item.variant.id) ?? 0) + item.quantity);
      }
    }
    return map;
  }, [enrichedItems]);

  const handleProductChange = (key: string, nextProductId: string) => {
    const product = productMap.get(nextProductId);
    if (!product) return;
    const activeVariants = (product.product_variants ?? []).filter((v) => v.is_active);
    const firstVariant =
      activeVariants.find((v) => v.stock_quantity > 0) ?? activeVariants[0];
    if (!firstVariant) return;

    const nextType: "ready_stock" | "preorder" =
      firstVariant.stock_quantity > 0
        ? "ready_stock"
        : product.is_preorder_available
          ? "preorder"
          : "ready_stock";

    setItems((prev) =>
      prev.map((item) =>
        item.key === key
          ? {
            ...item,
            product_id: nextProductId,
            variant_id: firstVariant.id,
            order_type: nextType,
            quantity: 1,
          }
          : item
      )
    );
    setSubmitError(null);
  };

  const handleVariantChange = (key: string, nextVariantId: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const product = productMap.get(item.product_id);
        const variant = (product?.product_variants ?? []).find(
          (v) => v.id === nextVariantId
        );
        if (!variant) return item;

        let nextType = item.order_type;
        if (nextType === "ready_stock" && variant.stock_quantity <= 0 && product?.is_preorder_available) {
          nextType = "preorder";
        }
        const nextQty =
          nextType === "ready_stock" && variant.stock_quantity > 0
            ? Math.min(item.quantity, variant.stock_quantity)
            : item.quantity;

        return {
          ...item,
          variant_id: nextVariantId,
          order_type: nextType,
          quantity: Math.max(1, nextQty),
        };
      })
    );
    setSubmitError(null);
  };

  const handleOrderTypeChange = (key: string, nextType: "ready_stock" | "preorder") => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const product = productMap.get(item.product_id);
        const variant = (product?.product_variants ?? []).find(
          (v) => v.id === item.variant_id
        );
        const maxStock = variant?.stock_quantity ?? 1;
        const nextQty =
          nextType === "ready_stock" && maxStock > 0
            ? Math.min(item.quantity, maxStock)
            : item.quantity;
        return { ...item, order_type: nextType, quantity: Math.max(1, nextQty) };
      })
    );
    setSubmitError(null);
  };

  const handleQuantityChange = (key: string, nextQty: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const clamped = Math.max(1, nextQty);
        return { ...item, quantity: clamped };
      })
    );
    setSubmitError(null);
  };

  const handleItemNotesChange = (key: string, item_notes: string) => {
    setItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, item_notes } : item))
    );
  };

  const handleAddItem = () => {
    const firstProduct = products[0];
    if (!firstProduct) return;
    const activeVariants = (firstProduct.product_variants ?? []).filter((v) => v.is_active);
    const firstVariant =
      activeVariants.find((v) => v.stock_quantity > 0) ?? activeVariants[0];
    if (!firstVariant) return;

    const orderType: "ready_stock" | "preorder" =
      firstVariant.stock_quantity > 0
        ? "ready_stock"
        : firstProduct.is_preorder_available
          ? "preorder"
          : "ready_stock";

    setItems((prev) => [
      ...prev,
      {
        key: makeDraftKey(),
        product_id: firstProduct.id,
        variant_id: firstVariant.id,
        order_type: orderType,
        quantity: 1,
        item_notes: "",
      },
    ]);
  };

  const handleRemoveItem = (key: string) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((i) => i.key !== key) : prev));
    setSubmitError(null);
  };

  const focusErrorBanner = () => {
    requestAnimationFrame(() => {
      errorBannerRef.current?.focus();
    });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (enrichedItems.length === 0) {
      setSubmitError("Tambahkan minimal 1 item kue untuk dipesan.");
      focusErrorBanner();
      return;
    }

    for (const item of enrichedItems) {
      if (!item.product || !item.variant) {
        setSubmitError("Pilih produk dan varian yang valid terlebih dahulu.");
        focusErrorBanner();
        return;
      }
      if (item.order_type === "ready_stock" && item.variant.stock_quantity <= 0) {
        setSubmitError(
          `Stok Ready Stock untuk "${item.product.name} - ${item.variant.variant_name}" sedang habis. Ubah ke Pre-order jika tersedia.`
        );
        focusErrorBanner();
        return;
      }
      if (item.order_type === "preorder" && !item.product.is_preorder_available) {
        setSubmitError(`Produk "${item.product.name}" tidak tersedia untuk Pre-order.`);
        focusErrorBanner();
        return;
      }
    }

    for (const [variantId, totalNeeded] of readyStockQtyByVariant.entries()) {
      const matched = enrichedItems.find((i) => i.variant?.id === variantId);
      const stock = matched?.variant?.stock_quantity ?? 0;
      if (totalNeeded > stock) {
        setSubmitError(
          `Total jumlah Ready Stock untuk "${matched?.product?.name} - ${matched?.variant?.variant_name}" melebihi stok tersedia (${stock} pcs).`
        );
        focusErrorBanner();
        return;
      }
    }

    if (effectiveScheduleMode === "slot") {
      if (!selectedSlotId) {
        setSubmitError(
          hasPreorder
            ? "Pesanan Pre-order wajib memilih slot produksi yang tersedia."
            : "Silakan pilih salah satu slot pengambilan."
        );
        focusErrorBanner();
        return;
      }
      const chosenSlot = slots.find((s) => s.id === selectedSlotId);
      if (hasPreorder && chosenSlot && chosenSlot.remaining_capacity < totalPreorderQty) {
        setSubmitError(
          `Sisa kuota slot hanya ${chosenSlot.remaining_capacity} pcs, sedangkan total Pre-order Anda ${totalPreorderQty} pcs.`
        );
        focusErrorBanner();
        return;
      }
    } else {
      if (!pickupDate || pickupDate < todayStr) {
        setSubmitError("Tanggal pengambilan tidak boleh di masa lalu.");
        focusErrorBanner();
        return;
      }
      if (!pickupTime) {
        setSubmitError("Jam pengambilan wajib diisi.");
        focusErrorBanner();
        return;
      }
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const { data } = await createStandardOrderApi({
        items: enrichedItems.map((i) => ({
          product_id: i.product_id,
          variant_id: i.variant_id,
          order_type: i.order_type,
          quantity: i.quantity,
          item_notes: i.item_notes.trim() || undefined,
        })),
        ...(effectiveScheduleMode === "slot"
          ? { production_slot_id: selectedSlotId }
          : { pickup_date: pickupDate, pickup_time: pickupTime }),
        notes: notes.trim() || undefined,
      });

      const createdOrder = data.data;
      if (createdOrder) {
        navigate(`/orders/${createdOrder.id}`, {
          replace: true,
          state: { justCreated: true },
        });
      } else {
        navigate("/orders", { replace: true });
      }
    } catch (err) {
      setSubmitError(toApiError(err).message);
      focusErrorBanner();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Memuat formulir pemesanan">
        <div className="h-32 animate-pulse rounded-2xl border border-beige bg-white" />
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="h-80 animate-pulse rounded-2xl border border-beige bg-white lg:col-span-2" />
          <div className="h-64 animate-pulse rounded-2xl border border-beige bg-white" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-2xl border border-beige bg-white p-8 text-center shadow-xs">
        <AlertIcon className="mx-auto h-10 w-10 text-error" />
        <h1 className="mt-4 text-xl font-bold text-espresso">
          Gagal Memuat Data Pemesanan
        </h1>
        <p className="mt-2 text-sm text-warm-gray-dark">{loadError}</p>
        <Link
          to="/catalog"
          className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory hover:bg-mocha-dark"
        >
          Kembali ke Katalog
        </Link>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-beige bg-white p-8 text-center shadow-xs">
        <h1 className="text-xl font-bold text-espresso">Belum Ada Produk Tersedia</h1>
        <p className="mt-2 text-sm text-warm-gray-dark">
          Saat ini belum ada produk aktif yang memiliki varian siap dipesan.
        </p>
        <Link
          to="/custom-cake"
          className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory hover:bg-mocha-dark"
        >
          Ajukan Custom Cake
        </Link>
      </div>
    );
  }

  const selectedSlot = slots.find((s) => s.id === selectedSlotId) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/catalog"
          className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-mocha hover:text-mocha-dark hover:underline"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Kembali ke Katalog
        </Link>
        <Link
          to="/custom-cake"
          className="inline-flex min-h-10 items-center rounded-xl border border-gold/60 bg-white px-4 py-2 text-xs font-semibold text-mocha transition-colors hover:bg-beige/40"
        >
          Butuh Desain Khusus? Ajukan Custom Cake
        </Link>
      </div>

      <header className="rounded-2xl border border-beige bg-white p-6 shadow-xs sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-mocha">
          Formulir Booking Patisserie
        </p>
        <h1 className="mt-2 font-serif text-2xl font-medium tracking-tight text-espresso sm:text-3xl">
          Buat Pesanan Ready Stock &amp; Pre-order
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-warm-gray-dark">
          Atur item kue, jumlah, dan jadwal pengambilan di toko. Cukup bayar{" "}
          <strong className="font-semibold text-espresso">DP 50%</strong> untuk
          mengamankan stok dan kuota produksi Anda selama 30 menit.
        </p>
      </header>

      {submitError && (
        <div
          ref={errorBannerRef}
          tabIndex={-1}
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-3 rounded-2xl border border-error/40 bg-error/[0.08] px-5 py-4 text-sm text-espresso"
        >
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-error" />
          <div>
            <p className="font-semibold text-error">Pesanan belum dapat diproses</p>
            <p className="mt-0.5 text-espresso">{submitError}</p>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        aria-labelledby="booking-form-heading"
        className="grid gap-6 lg:grid-cols-3 lg:items-start"
      >
        <h2 id="booking-form-heading" className="sr-only">
          Formulir Detail Pesanan dan Jadwal Pengambilan
        </h2>

        {/* Kolom Kiri: Daftar Item & Jadwal */}
        <div className="space-y-6 lg:col-span-2">
          {/* Daftar Item Kue */}
          <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-beige pb-4">
              <div>
                <h3 className="text-lg font-bold text-espresso">1. Item Kue Pesanan</h3>
                <p className="text-xs text-warm-gray-dark">
                  Anda dapat memesan beberapa varian atau menggabungkan Ready Stock dan Pre-order.
                </p>
              </div>
              {items.length < 20 && (
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-mocha/40 px-4 py-2 text-xs font-semibold text-mocha transition-colors hover:bg-ivory"
                >
                  + Tambah Kue Lain
                </button>
              )}
            </div>

            <div className="mt-5 space-y-5">
              {enrichedItems.map((item, idx) => {
                const thumbUrl = item.product ? getPrimaryImageUrl(item.product) : null;
                const readyAvailable = (item.variant?.stock_quantity ?? 0) > 0;
                const preorderAvailable = Boolean(item.product?.is_preorder_available);
                const maxReadyQty = item.variant?.stock_quantity ?? 0;

                return (
                  <div
                    key={item.key}
                    className="rounded-2xl border border-beige bg-ivory/40 p-4 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {thumbUrl ? (
                          <img
                            src={thumbUrl}
                            alt={item.product?.name ?? "Foto produk"}
                            className="h-14 w-14 shrink-0 rounded-xl border border-beige object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-beige bg-white text-[10px] text-warm-gray">
                            No Photo
                          </div>
                        )}
                        <div>
                          <span className="text-xs font-semibold text-mocha">
                            Item #{idx + 1}
                          </span>
                          <p className="text-sm font-bold text-espresso">
                            {formatRupiah(item.unitPrice)}{" "}
                            <span className="text-xs font-normal text-warm-gray-dark">
                              / pcs
                            </span>
                          </p>
                        </div>
                      </div>

                      {enrichedItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.key)}
                          className="min-h-10 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold text-error transition-colors hover:bg-error/10"
                        >
                          Hapus
                        </button>
                      )}
                    </div>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      {/* Pilih Produk */}
                      <div>
                        <label
                          htmlFor={`product-${item.key}`}
                          className="mb-1.5 block text-xs font-semibold text-espresso"
                        >
                          Produk Kue
                        </label>
                        <select
                          id={`product-${item.key}`}
                          name={`product_${idx}`}
                          value={item.product_id}
                          onChange={(e) => handleProductChange(item.key, e.target.value)}
                          className="min-h-12 w-full rounded-xl border border-beige bg-white px-3 text-base text-espresso sm:text-sm"
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Pilih Varian */}
                      <div>
                        <label
                          htmlFor={`variant-${item.key}`}
                          className="mb-1.5 block text-xs font-semibold text-espresso"
                        >
                          Varian &amp; Ukuran
                        </label>
                        <select
                          id={`variant-${item.key}`}
                          name={`variant_${idx}`}
                          value={item.variant_id}
                          onChange={(e) => handleVariantChange(item.key, e.target.value)}
                          className="min-h-12 w-full rounded-xl border border-beige bg-white px-3 text-base text-espresso sm:text-sm"
                        >
                          {item.variants.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.variant_name}
                              {v.size ? ` (${v.size})` : ""} — Ready {v.stock_quantity}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Jenis Pemesanan */}
                    <fieldset className="mt-4">
                      <legend className="mb-2 text-xs font-semibold text-espresso">
                        Jenis Pemesanan
                      </legend>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <label
                          className={`flex min-h-12 items-center gap-2.5 rounded-xl border-2 px-3.5 py-2.5 text-xs transition-colors ${!readyAvailable
                              ? "cursor-not-allowed border-transparent bg-beige/40 opacity-60"
                              : item.order_type === "ready_stock"
                                ? "cursor-pointer border-mocha bg-white"
                                : "cursor-pointer border-beige bg-white/60 hover:border-gold"
                            }`}
                        >
                          <input
                            type="radio"
                            name={`orderType_${item.key}`}
                            disabled={!readyAvailable}
                            checked={item.order_type === "ready_stock"}
                            onChange={() => handleOrderTypeChange(item.key, "ready_stock")}
                            className="h-4 w-4 accent-mocha"
                          />
                          <div>
                            <span className="block font-semibold text-espresso">
                              Ready Stock
                            </span>
                            <span className="text-warm-gray-dark">
                              {readyAvailable
                                ? `Sisa stok: ${maxReadyQty} pcs`
                                : "Stok fisik habis"}
                            </span>
                          </div>
                        </label>

                        <label
                          className={`flex min-h-12 items-center gap-2.5 rounded-xl border-2 px-3.5 py-2.5 text-xs transition-colors ${!preorderAvailable
                              ? "cursor-not-allowed border-transparent bg-beige/40 opacity-60"
                              : item.order_type === "preorder"
                                ? "cursor-pointer border-mocha bg-white"
                                : "cursor-pointer border-beige bg-white/60 hover:border-gold"
                            }`}
                        >
                          <input
                            type="radio"
                            name={`orderType_${item.key}`}
                            disabled={!preorderAvailable}
                            checked={item.order_type === "preorder"}
                            onChange={() => handleOrderTypeChange(item.key, "preorder")}
                            className="h-4 w-4 accent-mocha"
                          />
                          <div>
                            <span className="block font-semibold text-espresso">
                              Pre-order
                            </span>
                            <span className="text-warm-gray-dark">
                              {preorderAvailable
                                ? "Menggunakan kuota slot produksi"
                                : "Tidak tersedia untuk kue ini"}
                            </span>
                          </div>
                        </label>
                      </div>
                    </fieldset>

                    {/* Jumlah & Catatan Item */}
                    <div className="mt-4 grid gap-4 sm:grid-cols-[auto_1fr] sm:items-end">
                      <div>
                        <label
                          htmlFor={`item-qty-${item.key}`}
                          className="mb-1.5 block text-xs font-semibold text-espresso"
                        >
                          Jumlah (pcs)
                        </label>
                        <div className="inline-flex items-center rounded-xl border border-beige bg-white">
                          <button
                            type="button"
                            onClick={() =>
                              handleQuantityChange(item.key, item.quantity - 1)
                            }
                            disabled={item.quantity <= 1}
                            aria-label={`Kurangi jumlah item ${idx + 1}`}
                            className="grid h-12 w-12 cursor-pointer place-items-center text-base font-bold text-espresso hover:bg-ivory disabled:opacity-40"
                          >
                            −
                          </button>
                          <input
                            id={`item-qty-${item.key}`}
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={item.quantity}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/\D/g, "");
                              const parsed = digits ? Math.max(1, Number(digits)) : 1;
                              const bounded =
                                item.order_type === "ready_stock" && maxReadyQty > 0
                                  ? Math.min(maxReadyQty, parsed)
                                  : parsed;
                              handleQuantityChange(item.key, bounded);
                            }}
                            className="h-12 w-14 border-x border-beige bg-transparent text-center text-sm font-bold text-espresso outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleQuantityChange(
                                item.key,
                                item.order_type === "ready_stock" && maxReadyQty > 0
                                  ? Math.min(maxReadyQty, item.quantity + 1)
                                  : item.quantity + 1
                              )
                            }
                            disabled={
                              item.order_type === "ready_stock" &&
                              item.quantity >= maxReadyQty
                            }
                            aria-label={`Tambah jumlah item ${idx + 1}`}
                            className="grid h-12 w-12 cursor-pointer place-items-center text-base font-bold text-espresso hover:bg-ivory disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor={`item-notes-${item.key}`}
                          className="mb-1.5 block text-xs font-semibold text-espresso"
                        >
                          Catatan Item (Opsional)
                        </label>
                        <input
                          id={`item-notes-${item.key}`}
                          type="text"
                          maxLength={300}
                          value={item.item_notes}
                          onChange={(e) => handleItemNotesChange(item.key, e.target.value)}
                          placeholder="Contoh: Ucapan selamat ulang tahun di cokelat..."
                          className="min-h-12 w-full rounded-xl border border-beige bg-white px-3.5 text-base text-espresso placeholder:text-warm-gray sm:text-sm"
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex justify-end border-t border-beige/70 pt-3 text-sm">
                      <span className="text-warm-gray-dark">
                        Subtotal Item:{" "}
                        <strong className="font-bold text-espresso">
                          {formatRupiah(item.subtotal)}
                        </strong>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Jadwal Pengambilan */}
          <section className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6">
            <h3 className="text-lg font-bold text-espresso">
              2. Jadwal Pengambilan di Toko
            </h3>
            <p className="mt-1 text-xs text-warm-gray-dark">
              {hasPreorder
                ? `Pesanan Anda mengandung ${totalPreorderQty} pcs Pre-order, sehingga wajib memilih slot produksi dengan kuota mencukupi.`
                : "Anda dapat memilih slot pengambilan yang tersedia atau menentukan tanggal dan jam pengambilan langsung."}
            </p>

            {!hasPreorder && (
              <fieldset className="mt-4">
                <legend className="sr-only">Metode Pemilihan Jadwal</legend>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <label
                    className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-2 px-4 py-2.5 text-xs transition-colors ${effectiveScheduleMode === "slot"
                        ? "border-mocha bg-ivory"
                        : "border-beige bg-white hover:border-gold"
                      }`}
                  >
                    <input
                      type="radio"
                      name="scheduleMode"
                      checked={effectiveScheduleMode === "slot"}
                      onChange={() => setScheduleMode("slot")}
                      className="h-4 w-4 accent-mocha"
                    />
                    <span className="font-semibold text-espresso">
                      Pilih Slot Toko Tersedia
                    </span>
                  </label>
                  <label
                    className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-2 px-4 py-2.5 text-xs transition-colors ${effectiveScheduleMode === "manual"
                        ? "border-mocha bg-ivory"
                        : "border-beige bg-white hover:border-gold"
                      }`}
                  >
                    <input
                      type="radio"
                      name="scheduleMode"
                      checked={effectiveScheduleMode === "manual"}
                      onChange={() => setScheduleMode("manual")}
                      className="h-4 w-4 accent-mocha"
                    />
                    <span className="font-semibold text-espresso">
                      Atur Tanggal &amp; Jam Sendiri
                    </span>
                  </label>
                </div>
              </fieldset>
            )}

            {effectiveScheduleMode === "slot" ? (
              <div className="mt-4">
                {slots.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-beige bg-ivory/60 p-5 text-center text-sm text-warm-gray-dark">
                    Belum ada slot produksi yang dibuka oleh toko mulai hari ini.
                    {!hasPreorder &&
                      " Untuk Ready Stock, Anda dapat memilih 'Atur Tanggal & Jam Sendiri'."}
                  </div>
                ) : (
                  <fieldset className="space-y-2.5">
                    <legend className="mb-2 text-xs font-semibold text-espresso">
                      Pilih Slot Pengambilan
                    </legend>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {slots.map((slot) => {
                        const enoughForPreorder =
                          !hasPreorder || slot.remaining_capacity >= totalPreorderQty;
                        const disabled = !enoughForPreorder || slot.remaining_capacity <= 0;
                        const checked = selectedSlotId === slot.id;

                        return (
                          <label
                            key={slot.id}
                            className={`flex min-h-14 items-start gap-3 rounded-xl border-2 p-3.5 text-xs transition-colors ${disabled
                                ? "cursor-not-allowed border-beige/60 bg-beige/30 opacity-60"
                                : checked
                                  ? "cursor-pointer border-mocha bg-ivory"
                                  : "cursor-pointer border-beige bg-white hover:border-gold"
                              }`}
                          >
                            <input
                              type="radio"
                              name="production_slot_id"
                              value={slot.id}
                              disabled={disabled}
                              checked={checked}
                              onChange={() => {
                                setSelectedSlotId(slot.id);
                                setSubmitError(null);
                              }}
                              className="mt-1 h-4 w-4 accent-mocha"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-espresso">
                                {formatTanggal(slot.slot_date)}
                              </p>
                              <p className="mt-0.5 text-warm-gray-dark">
                                Pukul {formatJam(slot.start_time)} &ndash;{" "}
                                {formatJam(slot.end_time)} WIB
                              </p>
                              <p
                                className={`mt-1.5 font-semibold ${disabled ? "text-error" : "text-success"
                                  }`}
                              >
                                {slot.remaining_capacity <= 0
                                  ? "Kuota penuh"
                                  : !enoughForPreorder
                                    ? `Sisa kuota ${slot.remaining_capacity} (kurang dari ${totalPreorderQty})`
                                    : `Sisa kuota: ${slot.remaining_capacity} dari ${slot.capacity}`}
                              </p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                )}
              </div>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="pickup-date"
                    className="mb-1.5 block text-xs font-semibold text-espresso"
                  >
                    Tanggal Pengambilan
                  </label>
                  <input
                    id="pickup-date"
                    name="pickup_date"
                    type="date"
                    required
                    min={todayStr}
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-beige bg-white px-3.5 text-base text-espresso sm:text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="pickup-time"
                    className="mb-1.5 block text-xs font-semibold text-espresso"
                  >
                    Jam Pengambilan (WIB)
                  </label>
                  <input
                    id="pickup-time"
                    name="pickup_time"
                    type="time"
                    required
                    value={pickupTime}
                    onChange={(e) => setPickupTime(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-beige bg-white px-3.5 text-base text-espresso sm:text-sm"
                  />
                </div>
              </div>
            )}

            <div className="mt-5">
              <label
                htmlFor="order-notes"
                className="mb-1.5 block text-xs font-semibold text-espresso"
              >
                Catatan Pesanan Keseluruhan (Opsional)
              </label>
              <textarea
                id="order-notes"
                name="notes"
                rows={3}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tambahkan catatan khusus, misalnya permintaan lilin, pisau kue, atau nama penerima saat ambil..."
                className="w-full rounded-xl border border-beige bg-white p-3.5 text-base text-espresso placeholder:text-warm-gray sm:text-sm"
              />
            </div>
          </section>
        </div>

        {/* Kolom Kanan: Ringkasan Pesanan & DP 50% */}
        <aside className="rounded-2xl border border-beige bg-white p-5 shadow-xs sm:p-6 lg:sticky lg:top-24">
          <h3 className="font-serif text-xl font-semibold text-espresso">
            Ringkasan Pembayaran
          </h3>

          <dl className="mt-4 space-y-2.5 border-b border-beige pb-4 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-warm-gray-dark">Jumlah Item</dt>
              <dd className="font-semibold text-espresso">
                {enrichedItems.reduce((sum, i) => sum + i.quantity, 0)} pcs
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-warm-gray-dark">Jadwal Ambil</dt>
              <dd className="text-right font-medium text-espresso">
                {effectiveScheduleMode === "slot"
                  ? selectedSlot
                    ? `${formatTanggal(selectedSlot.slot_date)} · ${formatJam(
                      selectedSlot.start_time
                    )}`
                    : "Belum dipilih"
                  : `${formatTanggal(pickupDate)} · ${pickupTime}`}
              </dd>
            </div>
          </dl>

          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-warm-gray-dark">Total Harga</dt>
              <dd className="font-semibold text-espresso">
                {formatRupiah(subtotalAmount)}
              </dd>
            </div>
            <div className="flex justify-between text-base">
              <dt className="font-bold text-mocha">DP Wajib (50%)</dt>
              <dd className="font-bold text-mocha">{formatRupiah(dpAmount)}</dd>
            </div>
            <div className="flex justify-between text-xs">
              <dt className="text-warm-gray-dark">Sisa Pelunasan di Toko</dt>
              <dd className="font-semibold text-espresso">
                {formatRupiah(remainingAmount)}
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-gold/40 bg-ivory p-3.5 text-xs text-espresso">
            <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-mocha" />
            <p className="leading-relaxed">
              Setelah konfirmasi, stok Ready Stock dan kuota slot produksi Anda
              dikunci sementara selama <strong>30 menit</strong> untuk proses
              pembayaran DP 50%.
            </p>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-5 flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-mocha px-5 py-3 text-sm font-semibold text-ivory shadow-sm transition-colors hover:bg-mocha-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting
              ? "Memproses Pesanan..."
              : `Konfirmasi Booking (DP ${formatRupiah(dpAmount)})`}
          </button>
        </aside>
      </form>
    </div>
  );
}
