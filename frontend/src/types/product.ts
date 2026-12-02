// =============================================================
// TIPE DATA PRODUK, VARIAN, DAN GAMBAR (PRD §13.3 – §13.5)
// =============================================================

export interface ProductCategoryRef {
  id: string;
  name: string;
  is_active: boolean;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  variant_name: string;
  size: string | null;
  flavor: string | null;
  additional_price: number;
  stock_quantity: number;
  is_active: boolean;
  updated_at: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  image_url: string;
  is_primary: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  base_price: number;
  is_preorder_available: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  categories?: ProductCategoryRef | ProductCategoryRef[] | null;
  product_variants?: ProductVariant[];
  product_images?: ProductImage[];
}

export interface ProductPayload {
  category_id: string;
  name: string;
  description?: string | null;
  base_price: number;
  is_preorder_available: boolean;
  is_active: boolean;
}

export interface ProductVariantPayload {
  variant_name: string;
  size?: string | null;
  flavor?: string | null;
  additional_price: number;
  stock_quantity: number;
  is_active: boolean;
}
