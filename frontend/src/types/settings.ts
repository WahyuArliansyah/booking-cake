// =============================================================
// TIPE DATA PENGATURAN TOKO — Sesuai backend settings.controller
// =============================================================

export interface PublicStoreSettings {
  store_name: string;
  store_tagline: string;
  contact_phone: string | null;
  store_address: string | null;
  opening_hours: string;
  reservation_expiry_minutes: number;
  min_preorder_days: number;
  dp_refund_policy: string;
  late_pickup_policy: string;
}

export interface StoreSettings extends PublicStoreSettings {
  id: string;
  simulation_bank_name: string;
  simulation_account_number: string;
  simulation_account_holder: string;
  updated_by: string | null;
  updated_at: string | null;
  is_persisted: boolean;
}

export type UpdateStoreSettingsPayload = Partial<{
  store_name: string;
  store_tagline: string;
  contact_phone: string | null;
  store_address: string | null;
  opening_hours: string;
  reservation_expiry_minutes: number;
  min_preorder_days: number;
  dp_refund_policy: string;
  late_pickup_policy: string;
  simulation_bank_name: string;
  simulation_account_number: string;
  simulation_account_holder: string;
}>;
