// =============================================================
// TIPE DATA KATEGORI PRODUK (PRD §13.2)
// =============================================================

export interface Category {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface CategoryPayload {
  name: string;
  description?: string | null;
  is_active?: boolean;
}
