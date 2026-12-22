import crypto from "node:crypto";
import { env } from "../config/env";
import { supabaseAdmin } from "../config/supabase";
import { AppError } from "../utils/app-error";

export const ORDER_DETAIL_SELECT = `
  id,
  order_number,
  customer_id,
  production_slot_id,
  pickup_date,
  pickup_time,
  notes,
  subtotal,
  total_amount,
  dp_amount,
  remaining_amount,
  order_status,
  reservation_expires_at,
  confirmed_by,
  confirmed_at,
  created_at,
  updated_at,
  order_items (
    id,
    order_id,
    product_id,
    variant_id,
    order_type,
    product_name_snapshot,
    variant_snapshot,
    quantity,
    unit_price,
    subtotal,
    item_notes,
    custom_requests (
      id,
      order_item_id,
      design_description,
      flavor_request,
      size_request,
      reference_image_url,
      proposed_price,
      estimated_completion_at,
      approval_status,
      reviewed_by,
      reviewed_at,
      created_at
    )
  ),
  payments (
    id,
    payment_type,
    payment_method,
    amount,
    payment_status,
    reference_number,
    verified_by,
    paid_at,
    created_at
  ),
  order_status_history (
    id,
    old_status,
    new_status,
    changed_by,
    notes,
    created_at
  )
`;

export interface CustomerProfileSummary {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
}

/**
 * Menggabungkan ringkasan profil customer ke daftar pesanan secara batch
 * (aman dari bentrok multi-FK `customer_id`/`confirmed_by` di PostgREST).
 */
export async function attachCustomerProfiles<T extends { customer_id: string }>(
  orders: T[]
): Promise<Array<T & { customer: CustomerProfileSummary | null }>> {
  const customerIds = [...new Set(orders.map((o) => o.customer_id).filter(Boolean))];
  if (customerIds.length === 0) {
    return orders.map((o) => ({ ...o, customer: null }));
  }

  const { data: profiles, error } = await supabaseAdmin
    .from("profiles")
    .select("id, full_name, email, phone")
    .in("id", customerIds);

  if (error) {
    console.error("Gagal memuat profil customer untuk pesanan:", error.message);
    return orders.map((o) => ({ ...o, customer: null }));
  }

  const profileMap = new Map(
    (profiles ?? []).map((p) => [p.id, p as CustomerProfileSummary])
  );

  return orders.map((o) => ({
    ...o,
    customer: profileMap.get(o.customer_id) ?? null,
  }));
}

/* ---------- Helper Perhitungan & Nomor Pesanan ---------- */

/** Menghasilkan nomor pesanan unik, mis. BC-20261207-A3F91C. */
export function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `BC-${y}${m}${d}-${suffix}`;
}

/** Menghitung DP 50% dan sisa pelunasan sesuai PRD §7.1 (selalu dihitung di backend). */
export function calculateDpBreakdown(totalAmount: number) {
  const safeTotal = Math.max(0, Math.round(totalAmount));
  const dpAmount = Math.round(safeTotal * 0.5);
  const remainingAmount = safeTotal - dpAmount;
  return {
    total_amount: safeTotal,
    dp_amount: dpAmount,
    remaining_amount: remainingAmount,
  };
}

/** Menghitung batas waktu kedaluwarsa reservasi (default 30 menit, dapat diubah Owner di settings). */
export function computeReservationExpiry(
  expiryMinutes: number = env.RESERVATION_EXPIRY_MINUTES
): string {
  const safeMinutes = Math.max(1, Math.round(expiryMinutes));
  const expiresAt = new Date(Date.now() + safeMinutes * 60 * 1000);
  return expiresAt.toISOString();
}

/* ---------- Pencatatan Riwayat Status Pesanan ---------- */

export async function recordOrderStatusHistory(params: {
  orderId: string;
  oldStatus: string | null;
  newStatus: string;
  changedBy: string;
  notes?: string | null;
}) {
  const { error } = await supabaseAdmin.from("order_status_history").insert({
    order_id: params.orderId,
    old_status: params.oldStatus,
    new_status: params.newStatus,
    changed_by: params.changedBy,
    notes: params.notes ?? null,
  });

  if (error) {
    console.error("Gagal mencatat riwayat status pesanan:", error.message);
  }
}

/* ---------- Operasi Reservasi Stok & Kapasitas (Via RPC) ---------- */

export async function reserveVariantStock(variantId: string, qty: number) {
  const { error } = await supabaseAdmin.rpc("reserve_variant_stock", {
    p_variant_id: variantId,
    p_qty: qty,
  });

  if (error) {
    if (error.code === "PGRST202") {
      throw new AppError(
        500,
        "Fungsi database reserve_variant_stock belum dipasang. Jalankan backend/docs/sql/booking-rpc.sql di Supabase."
      );
    }
    throw new AppError(400, error.message);
  }
}

export async function releaseVariantStock(variantId: string, qty: number) {
  const { error } = await supabaseAdmin.rpc("release_variant_stock", {
    p_variant_id: variantId,
    p_qty: qty,
  });
  if (error) {
    console.error("Gagal mengembalikan stok varian:", error.message);
  }
}

export async function reserveProductionSlot(slotId: string, qty: number) {
  const { error } = await supabaseAdmin.rpc("reserve_production_slot", {
    p_slot_id: slotId,
    p_qty: qty,
  });

  if (error) {
    if (error.code === "PGRST202") {
      throw new AppError(
        500,
        "Fungsi database reserve_production_slot belum dipasang. Jalankan backend/docs/sql/booking-rpc.sql di Supabase."
      );
    }
    throw new AppError(400, error.message);
  }
}

export async function releaseProductionSlot(slotId: string, qty: number) {
  const { error } = await supabaseAdmin.rpc("release_production_slot", {
    p_slot_id: slotId,
    p_qty: qty,
  });
  if (error) {
    console.error("Gagal mengembalikan kapasitas slot:", error.message);
  }
}

/**
 * Melepas reservasi stok Ready Stock dan kapasitas Pre-order untuk 1 pesanan
 * secara aman (idempoten: hanya berjalan jika status transisi berhasil dikunci).
 */
export async function releaseReservationsForCancelledOrder(
  orderId: string,
  allowedCurrentStatuses: string[],
  actorId: string,
  reason: string
): Promise<boolean> {
  // Kunci perubahan status secara kondisional agar pelepasan hanya terjadi SEKALI (PRD §9.3)
  const { data: updatedOrder, error: updateError } = await supabaseAdmin
    .from("orders")
    .update({
      order_status: "cancelled",
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId)
    .in("order_status", allowedCurrentStatuses)
    .select("id, production_slot_id, order_status")
    .maybeSingle();

  if (updateError) {
    throw new AppError(500, "Gagal membatalkan status pesanan.");
  }

  // Jika null, berarti pesanan sudah dibatalkan/berubah oleh proses lain (aman dari pelepasan ganda)
  if (!updatedOrder) {
    return false;
  }

  const { data: items } = await supabaseAdmin
    .from("order_items")
    .select("variant_id, order_type, quantity")
    .eq("order_id", orderId);

  let slotQtyToRelease = 0;
  for (const item of items ?? []) {
    if (item.order_type === "ready_stock" && item.variant_id) {
      await releaseVariantStock(item.variant_id, item.quantity);
    } else if (
      (item.order_type === "preorder" || item.order_type === "custom") &&
      updatedOrder.production_slot_id
    ) {
      slotQtyToRelease += item.quantity;
    }
  }

  if (updatedOrder.production_slot_id && slotQtyToRelease > 0) {
    await releaseProductionSlot(updatedOrder.production_slot_id, slotQtyToRelease);
  }

  await recordOrderStatusHistory({
    orderId,
    oldStatus: allowedCurrentStatuses.join("/"),
    newStatus: "cancelled",
    changedBy: actorId,
    notes: reason,
  });

  return true;
}
