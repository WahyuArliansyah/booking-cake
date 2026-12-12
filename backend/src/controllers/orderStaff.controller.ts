import { z } from "zod";
import { supabaseAdmin } from "../config/supabase";
import {
  attachCustomerProfiles,
  ORDER_DETAIL_SELECT,
  recordOrderStatusHistory,
  releaseReservationsForCancelledOrder,
} from "../services/order.service";
import { listPaymentsByOrder } from "../services/payment.service";
import { AppError } from "../utils/app-error";
import { asyncHandler } from "../utils/async-handler";
import { recordAuditLog } from "../utils/audit-log";

/* ---------- Schema & Konstanta Transisi ---------- */

const uuidSchema = z.string().uuid("Format ID tidak valid");
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const orderStatusSchema = z.enum([
  "pending_payment",
  "pending_confirmation",
  "confirmed",
  "in_progress",
  "ready_for_pickup",
  "completed",
  "cancelled",
]);

const listManageOrdersQuerySchema = z.object({
  status: orderStatusSchema.optional(),
  pickup_date: z.string().regex(DATE_RE).optional(),
  from: z.string().regex(DATE_RE).optional(),
  to: z.string().regex(DATE_RE).optional(),
  order_type: z.enum(["ready_stock", "preorder", "custom"]).optional(),
  search: z.string().trim().max(100).optional(),
});

const updateOrderStatusSchema = z.object({
  new_status: z.enum(
    ["confirmed", "in_progress", "ready_for_pickup", "completed", "cancelled"],
    {
      message:
        "Status tujuan harus confirmed, in_progress, ready_for_pickup, completed, atau cancelled",
    }
  ),
  notes: z
    .string()
    .trim()
    .max(300, "Catatan perubahan status maksimal 300 karakter")
    .optional(),
});

// Aturan transisi status pesanan sesuai PRD §8.1 & §8.2
const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  pending_payment: ["cancelled"],
  pending_confirmation: ["confirmed", "cancelled"],
  confirmed: ["in_progress", "ready_for_pickup", "cancelled"],
  in_progress: ["ready_for_pickup", "cancelled"],
  ready_for_pickup: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

const STATUS_LABELS: Record<string, string> = {
  pending_payment: "Menunggu Pembayaran DP",
  pending_confirmation: "Menunggu Konfirmasi",
  confirmed: "Dikonfirmasi",
  in_progress: "Sedang Diproses",
  ready_for_pickup: "Siap Diambil",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

function getTodayUtcDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/* ---------- Handler Operasional Cashier & Owner ---------- */

// GET /api/orders/manage — Daftar seluruh pesanan beserta filter & profil customer (Staff/Owner)
export const listManageOrders = asyncHandler(async (req, res) => {
  const queryParams = listManageOrdersQuerySchema.parse(req.query);

  let dbQuery = supabaseAdmin
    .from("orders")
    .select(ORDER_DETAIL_SELECT)
    .order("created_at", { ascending: false });

  if (queryParams.status) {
    dbQuery = dbQuery.eq("order_status", queryParams.status);
  }
  if (queryParams.pickup_date) {
    dbQuery = dbQuery.eq("pickup_date", queryParams.pickup_date);
  }
  if (queryParams.from) {
    dbQuery = dbQuery.gte("pickup_date", queryParams.from);
  }
  if (queryParams.to) {
    dbQuery = dbQuery.lte("pickup_date", queryParams.to);
  }

  const [{ data: orders, error }, { data: allStatuses, error: countErr }] =
    await Promise.all([
      dbQuery,
      supabaseAdmin.from("orders").select("order_status"),
    ]);

  if (error || countErr) {
    throw new AppError(500, "Gagal memuat daftar pesanan operasional.");
  }

  const enrichedOrders = await attachCustomerProfiles(orders ?? []);

  const searchTerm = queryParams.search?.toLowerCase();
  const filtered = enrichedOrders.filter((order) => {
    if (queryParams.order_type) {
      const hasType = (order.order_items ?? []).some(
        (item: { order_type: string }) => item.order_type === queryParams.order_type
      );
      if (!hasType) return false;
    }

    if (searchTerm) {
      const matchesOrderNo = order.order_number.toLowerCase().includes(searchTerm);
      const matchesName =
        order.customer?.full_name.toLowerCase().includes(searchTerm) ?? false;
      const matchesEmail =
        order.customer?.email.toLowerCase().includes(searchTerm) ?? false;
      const matchesPhone =
        order.customer?.phone?.toLowerCase().includes(searchTerm) ?? false;
      if (!matchesOrderNo && !matchesName && !matchesEmail && !matchesPhone) {
        return false;
      }
    }

    return true;
  });

  const countsByStatus: Record<string, number> = {
    pending_payment: 0,
    pending_confirmation: 0,
    confirmed: 0,
    in_progress: 0,
    ready_for_pickup: 0,
    completed: 0,
    cancelled: 0,
  };

  for (const row of allStatuses ?? []) {
    if (row.order_status in countsByStatus) {
      countsByStatus[row.order_status] += 1;
    }
  }

  res.json({
    success: true,
    data: {
      orders: filtered,
      counts_by_status: countsByStatus,
    },
  });
});

// GET /api/orders/manage/summary — Ringkasan metrik operasional harian (Staff/Owner)
export const getOperationalSummary = asyncHandler(async (_req, res) => {
  const todayStr = getTodayUtcDate();

  const [
    { data: ordersRows, error: ordErr },
    { count: pendingCashCount, error: cashErr },
    { count: pendingCustomCount, error: customErr },
  ] = await Promise.all([
    supabaseAdmin.from("orders").select("order_status, pickup_date"),
    supabaseAdmin
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("payment_method", "cash")
      .eq("payment_status", "pending"),
    supabaseAdmin
      .from("custom_requests")
      .select("id", { count: "exact", head: true })
      .eq("approval_status", "pending"),
  ]);

  if (ordErr || cashErr || customErr) {
    throw new AppError(500, "Gagal memuat ringkasan operasional.");
  }

  const countsByStatus: Record<string, number> = {
    pending_payment: 0,
    pending_confirmation: 0,
    confirmed: 0,
    in_progress: 0,
    ready_for_pickup: 0,
    completed: 0,
    cancelled: 0,
  };

  let todayPickupCount = 0;
  for (const row of ordersRows ?? []) {
    if (row.order_status in countsByStatus) {
      countsByStatus[row.order_status] += 1;
    }
    if (
      row.pickup_date === todayStr &&
      ["confirmed", "in_progress", "ready_for_pickup"].includes(row.order_status)
    ) {
      todayPickupCount += 1;
    }
  }

  res.json({
    success: true,
    data: {
      today_date: todayStr,
      total_orders: (ordersRows ?? []).length,
      today_pickup_count: todayPickupCount,
      pending_cash_payments_count: pendingCashCount ?? 0,
      pending_custom_reviews_count: pendingCustomCount ?? 0,
      counts_by_status: countsByStatus,
    },
  });
});

// PATCH /api/orders/:id/status — Perbarui tahapan status pesanan oleh Cashier/Owner (PRD §8.1 & §15 No. 15, 19)
export const updateOrderStatus = asyncHandler(async (req, res) => {
  const orderId = uuidSchema.parse(req.params.id);
  const input = updateOrderStatusSchema.parse(req.body);
  const staffId = req.user!.id;

  const { data: order, error: findErr } = await supabaseAdmin
    .from("orders")
    .select(
      "id, order_number, customer_id, order_status, total_amount, dp_amount, remaining_amount"
    )
    .eq("id", orderId)
    .maybeSingle();

  if (findErr) throw new AppError(500, "Gagal memeriksa data pesanan.");
  if (!order) throw new AppError(404, "Pesanan tidak ditemukan.");

  const currentStatus = order.order_status;
  const targetStatus = input.new_status;

  if (currentStatus === targetStatus) {
    throw new AppError(
      400,
      `Pesanan sudah berada pada status ${STATUS_LABELS[targetStatus] ?? targetStatus}.`
    );
  }

  const allowedTargets = ALLOWED_TRANSITIONS[currentStatus] ?? [];
  if (!allowedTargets.includes(targetStatus)) {
    throw new AppError(
      400,
      `Transisi status dari "${STATUS_LABELS[currentStatus] ?? currentStatus}" ke "${STATUS_LABELS[targetStatus] ?? targetStatus}" tidak diizinkan.`
    );
  }

  const payments = await listPaymentsByOrder(order.id);
  const paidPayments = payments.filter((p) => p.payment_status === "paid");
  const totalPaid = paidPayments.reduce((sum, p) => sum + Number(p.amount), 0);
  const dpPaid = paidPayments.some((p) => p.payment_type === "dp");
  const finalPaid = paidPayments.some((p) => p.payment_type === "final");

  // PRD §8.1: Tidak boleh dikonfirmasi sebelum DP 50% terbayar
  if (targetStatus === "confirmed" && !dpPaid) {
    throw new AppError(
      400,
      "Pesanan belum dapat dikonfirmasi karena pembayaran DP 50% belum tercatat lunas."
    );
  }

  // PRD §8.1 & §15 No. 15: Tidak boleh ditandai selesai sebelum pelunasan tercatat
  if (targetStatus === "completed") {
    const isFullySettled =
      dpPaid &&
      (Number(order.remaining_amount) <= 0 ||
        finalPaid ||
        totalPaid >= Number(order.total_amount));

    if (!isFullySettled) {
      throw new AppError(
        400,
        "Pesanan belum dapat ditandai Selesai sebelum pelunasan sisa pembayaran dicatat lunas."
      );
    }
  }

  // Pembatalan oleh Cashier/Owner
  if (targetStatus === "cancelled") {
    const preProductionStatuses = [
      "pending_payment",
      "pending_confirmation",
      "confirmed",
    ];
    const reasonText =
      input.notes?.trim() ||
      `Dibatalkan oleh ${req.user!.role === "owner" ? "Owner" : "Cashier"}`;

    if (preProductionStatuses.includes(currentStatus)) {
      const released = await releaseReservationsForCancelledOrder(
        order.id,
        [currentStatus],
        staffId,
        reasonText
      );
      if (!released) {
        throw new AppError(
          409,
          "Status pesanan sudah berubah oleh petugas lain sebelum pembatalan selesai."
        );
      }
    } else {
      // Sudah masuk tahap produksi (in_progress / ready_for_pickup — PRD §8.2 & §15 No. 14)
      if (!input.notes || input.notes.trim().length < 5) {
        throw new AppError(
          400,
          "Pembatalan pesanan yang sudah diproduksi wajib menyertakan alasan minimal 5 karakter."
        );
      }

      const { data: cancelledOrder, error: cancelErr } = await supabaseAdmin
        .from("orders")
        .update({
          order_status: "cancelled",
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id)
        .eq("order_status", currentStatus)
        .select("id")
        .maybeSingle();

      if (cancelErr) throw new AppError(500, "Gagal membatalkan pesanan.");
      if (!cancelledOrder) {
        throw new AppError(
          409,
          "Status pesanan berubah secara bersamaan. Muat ulang data pesanan."
        );
      }

      await recordOrderStatusHistory({
        orderId: order.id,
        oldStatus: currentStatus,
        newStatus: "cancelled",
        changedBy: staffId,
        notes: `Pembatalan tahap produksi: ${reasonText}`,
      });
    }

    await recordAuditLog({
      actorId: staffId,
      action: "order.cancelled_by_staff",
      entityType: "order",
      entityId: order.id,
      metadata: {
        order_number: order.order_number,
        old_status: currentStatus,
        reason: reasonText,
      },
    });

    const { data: updatedDetail } = await supabaseAdmin
      .from("orders")
      .select(ORDER_DETAIL_SELECT)
      .eq("id", order.id)
      .single();

    const [enriched] = updatedDetail
      ? await attachCustomerProfiles([updatedDetail])
      : [null];

    return res.json({
      success: true,
      message: "Pesanan berhasil dibatalkan.",
      data: enriched,
    });
  }

  // Transisi maju: confirmed, in_progress, ready_for_pickup, completed
  const nowIso = new Date().toISOString();
  const updatePayload: Record<string, unknown> = {
    order_status: targetStatus,
    updated_at: nowIso,
  };

  if (targetStatus === "confirmed") {
    updatePayload.confirmed_by = staffId;
    updatePayload.confirmed_at = nowIso;
  }

  // Conditional atomic update (PRD §15 No. 19: cegah konflik jika Owner & Cashier klik bersamaan)
  const { data: updatedRow, error: updErr } = await supabaseAdmin
    .from("orders")
    .update(updatePayload)
    .eq("id", order.id)
    .eq("order_status", currentStatus)
    .select("id")
    .maybeSingle();

  if (updErr) {
    throw new AppError(500, "Gagal memperbarui status pesanan.");
  }
  if (!updatedRow) {
    throw new AppError(
      409,
      "Status pesanan baru saja diubah oleh petugas lain. Silakan muat ulang halaman."
    );
  }

  const defaultNote = `Status diperbarui menjadi ${STATUS_LABELS[targetStatus] ?? targetStatus}`;
  await recordOrderStatusHistory({
    orderId: order.id,
    oldStatus: currentStatus,
    newStatus: targetStatus,
    changedBy: staffId,
    notes: input.notes?.trim() || defaultNote,
  });

  await recordAuditLog({
    actorId: staffId,
    action: "order.status_updated",
    entityType: "order",
    entityId: order.id,
    metadata: {
      order_number: order.order_number,
      old_status: currentStatus,
      new_status: targetStatus,
      notes: input.notes?.trim() || null,
    },
  });

  const { data: fullOrder } = await supabaseAdmin
    .from("orders")
    .select(ORDER_DETAIL_SELECT)
    .eq("id", order.id)
    .single();

  const [enriched] = fullOrder ? await attachCustomerProfiles([fullOrder]) : [null];

  res.json({
    success: true,
    message: `Status pesanan berhasil diperbarui menjadi ${STATUS_LABELS[targetStatus] ?? targetStatus}.`,
    data: enriched,
  });
});
