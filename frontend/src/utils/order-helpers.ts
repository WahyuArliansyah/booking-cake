// =============================================================
// HELPER FORMAT & LABEL STATUS PESANAN (BERSAMA)
// =============================================================

import type {
  CustomApprovalStatus,
  CustomRequest,
  Order,
  OrderItem,
  OrderStatus,
  OrderType,
  PaymentStatus,
} from "../types/order";

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string; description: string }
> = {
  pending_payment: {
    label: "Menunggu Pembayaran DP",
    badgeClass: "border-warning/40 bg-warning/10 text-warning",
    description: "Silakan selesaikan pembayaran DP 50% sebelum batas reservasi berakhir.",
  },
  pending_confirmation: {
    label: "Menunggu Konfirmasi",
    badgeClass: "border-info/40 bg-info/10 text-info",
    description: "Menunggu peninjauan atau konfirmasi dari pihak toko.",
  },
  confirmed: {
    label: "Dikonfirmasi",
    badgeClass: "border-mocha/40 bg-mocha/10 text-mocha",
    description: "Pesanan telah dikonfirmasi dan dijadwalkan oleh toko.",
  },
  in_progress: {
    label: "Sedang Diproses",
    badgeClass: "border-gold/60 bg-gold/15 text-mocha-dark",
    description: "Kue Anda sedang dibuat oleh tim patisserie kami.",
  },
  ready_for_pickup: {
    label: "Siap Diambil",
    badgeClass: "border-success/40 bg-success/10 text-success",
    description: "Kue sudah siap diambil sesuai jadwal pengambilan.",
  },
  completed: {
    label: "Selesai",
    badgeClass: "border-success/50 bg-success/15 text-success",
    description: "Pesanan telah diambil dan dilunasi.",
  },
  cancelled: {
    label: "Dibatalkan",
    badgeClass: "border-error/40 bg-error/10 text-error",
    description: "Pesanan dibatalkan dan reservasi telah dilepas.",
  },
};

export const ORDER_TYPE_LABEL: Record<OrderType, string> = {
  ready_stock: "Ready Stock",
  preorder: "Pre-order",
  custom: "Custom Cake",
};

export const CUSTOM_APPROVAL_META: Record<
  CustomApprovalStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: "Menunggu Peninjauan Owner",
    badgeClass: "border-info/40 bg-info/10 text-info",
  },
  approved: {
    label: "Penawaran Disetujui Owner",
    badgeClass: "border-success/40 bg-success/10 text-success",
  },
  revision: {
    label: "Perlu Revisi Customer",
    badgeClass: "border-warning/40 bg-warning/10 text-warning",
  },
  rejected: {
    label: "Pengajuan Ditolak",
    badgeClass: "border-error/40 bg-error/10 text-error",
  },
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  unpaid: "Belum Dibayar",
  pending: "Menunggu Verifikasi",
  partially_paid: "DP Terbayar (Sebagian)",
  paid: "Lunas",
  failed: "Gagal",
  refunded: "Dana Dikembalikan",
  partially_refunded: "Dikembalikan Sebagian",
};

/** Format tanggal YYYY-MM-DD menjadi format Indonesia yang mudah dibaca. */
export function formatTanggal(dateStr: string | null | undefined): string {
  if (!dateStr) return "-";
  const clean = dateStr.slice(0, 10);
  const [y, m, d] = clean.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

/** Format jam HH:mm:ss menjadi HH:mm WIB. */
export function formatJam(timeStr: string | null | undefined): string {
  if (!timeStr) return "-";
  return timeStr.slice(0, 5);
}

/** Format timestamp ISO lengkap menjadi tanggal & jam lokal. */
export function formatDateTime(isoStr: string | null | undefined): string {
  if (!isoStr) return "-";
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return isoStr;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(dt);
}

/** Ambil CustomRequest tunggal dari OrderItem (Supabase bisa return object atau array). */
export function extractCustomRequest(item: OrderItem): CustomRequest | null {
  if (!item.custom_requests) return null;
  if (Array.isArray(item.custom_requests)) {
    return item.custom_requests[0] ?? null;
  }
  return item.custom_requests;
}

/** Cek apakah pesanan berisi Custom Cake yang sudah diberi harga oleh Owner dan menunggu persetujuan Customer. */
export function getPendingCustomerApproval(order: Order): CustomRequest | null {
  if (order.order_status !== "pending_confirmation") return null;
  for (const item of order.order_items ?? []) {
    const customReq = extractCustomRequest(item);
    if (
      customReq &&
      customReq.approval_status === "approved" &&
      customReq.proposed_price !== null &&
      Number(customReq.proposed_price) > 0
    ) {
      return customReq;
    }
  }
  return null;
}

/** Hitung sisa waktu reservasi (mm:ss) sebelum kedaluwarsa. */
export function getRemainingReservationText(
  expiresAt: string | null | undefined,
  nowMs: number
): { expired: boolean; label: string } | null {
  if (!expiresAt) return null;
  const target = Date.parse(expiresAt);
  if (Number.isNaN(target)) return null;
  const diffSec = Math.floor((target - nowMs) / 1000);
  if (diffSec <= 0) {
    return { expired: true, label: "Batas waktu reservasi telah berakhir" };
  }
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return {
    expired: false,
    label: `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`,
  };
}
