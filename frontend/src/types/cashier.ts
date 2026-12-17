// =============================================================
// TIPE DATA MANAJEMEN AKUN CASHIER (OWNER)
// Sesuai respons backend cashier.controller.ts
// =============================================================

export interface CashierAccount {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: "cashier";
  avatar_url: string | null;
  is_active: boolean;
  last_sign_in_at: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface CashierSummary {
  total: number;
  active: number;
  inactive: number;
}

export interface ListCashiersFilters {
  status?: "active" | "inactive";
  search?: string;
}

export interface ListCashiersResult {
  cashiers: CashierAccount[];
  summary: CashierSummary;
}

export interface CreateCashierPayload {
  full_name: string;
  email: string;
  password: string;
  phone?: string | null;
}

export interface UpdateCashierPayload {
  full_name?: string;
  phone?: string | null;
  password?: string;
}
