import { env } from "../config/env";
import { supabaseAdmin } from "../config/supabase";
import { AppError } from "../utils/app-error";

export interface StoreSettings {
  id: string;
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
  updated_by: string | null;
  updated_at: string | null;
  is_persisted: boolean;
}

export type UpdateStoreSettingsInput = Partial<{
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

export function getDefaultStoreSettings(): StoreSettings {
  return {
    id: "default",
    store_name: "Booking Cake",
    store_tagline: "Modern Luxury Patisserie",
    contact_phone: null,
    store_address: null,
    opening_hours: "09:00 - 20:00 WIB",
    reservation_expiry_minutes: env.RESERVATION_EXPIRY_MINUTES,
    min_preorder_days: 0,
    dp_refund_policy:
      "DP 50% tidak dikembalikan otomatis. Pembatalan atau pengembalian dana ditinjau oleh Owner/Kasir sesuai kondisi pesanan.",
    late_pickup_policy:
      "Pesanan disimpan maksimal 1x24 jam sesuai standar penyimpanan patisserie. Jika terlambat mengambil, harap konfirmasi ke toko.",
    simulation_bank_name: "Bank BCA",
    simulation_account_number: "8810-0012-3456",
    simulation_account_holder: "Booking Cake Patisserie (Simulasi)",
    updated_by: null,
    updated_at: null,
    is_persisted: false,
  };
}

const SETTINGS_SELECT = `
  id,
  store_name,
  store_tagline,
  contact_phone,
  store_address,
  opening_hours,
  reservation_expiry_minutes,
  min_preorder_days,
  dp_refund_policy,
  late_pickup_policy,
  simulation_bank_name,
  simulation_account_number,
  simulation_account_holder,
  updated_by,
  updated_at
`;

function isMissingTableError(code?: string): boolean {
  return code === "PGRST205" || code === "42P01";
}

/**
 * Mengambil pengaturan toko aktif dari database; bila tabel belum dijalankan
 * di Supabase, tetap mengembalikan default PRD agar alur booking tidak terganggu.
 */
export async function getStoreSettings(): Promise<StoreSettings> {
  const defaults = getDefaultStoreSettings();

  const { data, error } = await supabaseAdmin
    .from("store_settings")
    .select(SETTINGS_SELECT)
    .eq("id", "default")
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error.code)) {
      return defaults;
    }
    console.error("Gagal membaca pengaturan toko:", error.message);
    return defaults;
  }

  if (!data) {
    return defaults;
  }

  return {
    ...defaults,
    ...data,
    reservation_expiry_minutes: Number(data.reservation_expiry_minutes),
    min_preorder_days: Number(data.min_preorder_days),
    is_persisted: true,
  };
}

/** Memperbarui pengaturan toko (khusus Owner). */
export async function updateStoreSettings(
  updates: UpdateStoreSettingsInput,
  ownerId: string
): Promise<StoreSettings> {
  const current = await getStoreSettings();
  const nowIso = new Date().toISOString();

  const payload = {
    id: "default",
    store_name: updates.store_name ?? current.store_name,
    store_tagline: updates.store_tagline ?? current.store_tagline,
    contact_phone:
      updates.contact_phone !== undefined
        ? updates.contact_phone
        : current.contact_phone,
    store_address:
      updates.store_address !== undefined
        ? updates.store_address
        : current.store_address,
    opening_hours: updates.opening_hours ?? current.opening_hours,
    reservation_expiry_minutes:
      updates.reservation_expiry_minutes ?? current.reservation_expiry_minutes,
    min_preorder_days: updates.min_preorder_days ?? current.min_preorder_days,
    dp_refund_policy: updates.dp_refund_policy ?? current.dp_refund_policy,
    late_pickup_policy: updates.late_pickup_policy ?? current.late_pickup_policy,
    simulation_bank_name:
      updates.simulation_bank_name ?? current.simulation_bank_name,
    simulation_account_number:
      updates.simulation_account_number ?? current.simulation_account_number,
    simulation_account_holder:
      updates.simulation_account_holder ?? current.simulation_account_holder,
    updated_by: ownerId,
    updated_at: nowIso,
  };

  const { data, error } = await supabaseAdmin
    .from("store_settings")
    .upsert(payload, { onConflict: "id" })
    .select(SETTINGS_SELECT)
    .single();

  if (error) {
    if (isMissingTableError(error.code)) {
      throw new AppError(
        500,
        "Tabel store_settings belum dipasang di Supabase. Jalankan backend/docs/sql/store-settings.sql di SQL Editor Supabase terlebih dahulu."
      );
    }
    throw new AppError(500, `Gagal menyimpan pengaturan toko: ${error.message}`);
  }

  return {
    ...data,
    reservation_expiry_minutes: Number(data.reservation_expiry_minutes),
    min_preorder_days: Number(data.min_preorder_days),
    is_persisted: true,
  };
}
