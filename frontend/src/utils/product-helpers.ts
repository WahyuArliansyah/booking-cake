// =============================================================
// HELPER FORMAT & DATA PRODUK (BERSAMA)
// =============================================================

import type { Product } from "../types/product";

export const formatRupiah = (val: number): string =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val);

export function getCategoryName(product: Product): string {
  if (!product.categories) return "Kue Pilihan";
  const cat = Array.isArray(product.categories)
    ? product.categories[0]
    : product.categories;
  return cat?.name ?? "Kue Pilihan";
}

export function getPrimaryImageUrl(product: Product): string | null {
  const images = product.product_images ?? [];
  if (images.length === 0) return null;
  return (images.find((img) => img.is_primary) ?? images[0]).image_url;
}

export function getTotalReadyStock(product: Product): number {
  return (product.product_variants ?? []).reduce(
    (sum, v) => sum + (v.is_active ? v.stock_quantity : 0),
    0
  );
}
