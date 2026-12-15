import { z } from "zod";
import { supabaseAdmin } from "../config/supabase";
import {
  attachCustomerProfiles,
  ORDER_DETAIL_SELECT,
  recordOrderStatusHistory,
} from "../services/order.service";
import { AppError } from "../utils/app-error";
import { asyncHandler } from "../utils/async-handler";
import { recordAuditLog } from "../utils/audit-log";

/* ---------- Schema Validasi ---------- */

const uuidSchema = z.string().uuid("Format ID tidak valid");

const listCustomManageQuerySchema = z.object({
  approval_status: z
    .enum(["pending", "approved", "rejected", "revision"])
    .optional(),
  search: z.string().trim().max(100).optional(),
});

const reviewCustomCakeSchema = z
  .object({
    decision: z.enum(["approved", "rejected", "revision"], {
      message: "Keputusan peninjauan harus approved, rejected, atau revision",
    }),
    proposed_price: z
      .number({ message: "Harga penawaran harus berupa angka" })
      .positive("Harga penawaran harus lebih dari 0")
      .max(100_000_000, "Harga penawaran melebihi batas wajar")
      .optional(),
    estimated_completion_at: z
      .string()
      .trim()
      .refine((v) => !Number.isNaN(Date.parse(v)), {
        message: "Format estimasi waktu selesai tidak valid",
      })
      .nullable()
      .optional(),
    production_slot_id: z.string().uuid("Slot produksi tidak valid").nullable().optional(),
    notes: z
      .string()
      .trim()
      .max(500, "Catatan peninjauan maksimal 500 karakter")
      .optional(),
  })
  .superRefine((val, ctx) => {
    if (val.decision === "approved" && (!val.proposed_price || val.proposed_price <= 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["proposed_price"],
        message: "Harga penawaran per kue wajib diisi jika pengajuan disetujui",
      });
    }
    if (
      (val.decision === "rejected" || val.decision === "revision") &&
      (!val.notes || val.notes.trim().length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["notes"],
        message:
          val.decision === "rejected"
            ? "Alasan penolakan wajib diisi minimal 5 karakter"
            : "Catatan permintaan revisi wajib diisi minimal 5 karakter",
      });
    }
  });

const reviseCustomCakeSchema = z.object({
  design_description: z
    .string()
    .trim()
    .min(10, "Deskripsi desain minimal 10 karakter")
    .max(2000, "Deskripsi desain maksimal 2000 karakter"),
  flavor_request: z
    .string()
    .trim()
    .min(2, "Permintaan rasa minimal 2 karakter")
    .max(100, "Permintaan rasa maksimal 100 karakter"),
  size_request: z
    .string()
    .trim()
    .min(1, "Ukuran kue wajib diisi")
    .max(80, "Ukuran maksimal 80 karakter"),
  quantity: z
    .number({ message: "Jumlah harus berupa angka" })
    .int("Jumlah harus bilangan bulat")
    .min(1, "Jumlah minimal 1"),
  reference_image_url: z.string().trim().max(1000).nullable().optional(),
  notes: z.string().trim().max(500, "Catatan pesanan maksimal 500 karakter").optional(),
});

/* ---------- Handler Khusus Owner: Daftar & Peninjauan Custom Cake ---------- */

// GET /api/orders/custom/manage — Daftar seluruh pengajuan Custom Cake (khusus Owner)
export const listManageCustomCakes = asyncHandler(async (req, res) => {
  const queryParams = listCustomManageQuerySchema.parse(req.query);

  let dbQuery = supabaseAdmin
    .from("custom_requests")
    .select(
      `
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
      created_at,
      order_items (
        id,
        order_id,
        quantity,
        unit_price,
        subtotal,
        item_notes,
        orders (
          id,
          order_number,
          customer_id,
          production_slot_id,
          pickup_date,
          pickup_time,
          notes,
          total_amount,
          dp_amount,
          order_status,
          created_at
        )
      )
    `
    )
    .order("created_at", { ascending: false });

  if (queryParams.approval_status) {
    dbQuery = dbQuery.eq("approval_status", queryParams.approval_status);
  }

  const [{ data: rows, error }, { data: allStatuses, error: countErr }] =
    await Promise.all([
      dbQuery,
      supabaseAdmin.from("custom_requests").select("approval_status"),
    ]);

  if (error || countErr) {
    throw new AppError(500, "Gagal memuat daftar pengajuan Custom Cake.");
  }

  // Normalisasi relasi bersarang + kumpulkan slot ID & order context untuk profil customer
  const normalized = (rows ?? []).map((row) => {
    const orderItem = Array.isArray(row.order_items)
      ? row.order_items[0]
      : row.order_items;
    const orderObj = orderItem
      ? Array.isArray(orderItem.orders)
        ? orderItem.orders[0]
        : orderItem.orders
      : null;

    return {
      ...row,
      order_item: orderItem
        ? {
            id: orderItem.id,
            order_id: orderItem.order_id,
            quantity: orderItem.quantity,
            unit_price: orderItem.unit_price,
            subtotal: orderItem.subtotal,
            item_notes: orderItem.item_notes,
          }
        : null,
      order: orderObj ?? null,
      order_items: undefined,
    };
  });

  const ordersToEnrich = normalized
    .map((r) => r.order)
    .filter((o): o is NonNullable<typeof o> => Boolean(o));

  const enrichedOrders = await attachCustomerProfiles(ordersToEnrich);
  const orderMap = new Map(enrichedOrders.map((o) => [o.id, o]));

  // Ambil info slot produksi jika pengajuan sudah memilih slot
  const slotIds = [
    ...new Set(
      ordersToEnrich
        .map((o) => o.production_slot_id)
        .filter((sid): sid is string => Boolean(sid))
    ),
  ];

  const slotMap = new Map<
    string,
    {
      id: string;
      slot_date: string;
      start_time: string;
      end_time: string;
      capacity: number;
      reserved_capacity: number;
      remaining_capacity: number;
      is_available: boolean;
    }
  >();

  if (slotIds.length > 0) {
    const { data: slotsData } = await supabaseAdmin
      .from("production_slots")
      .select("id, slot_date, start_time, end_time, capacity, reserved_capacity, is_available")
      .in("id", slotIds);

    for (const s of slotsData ?? []) {
      slotMap.set(s.id, {
        ...s,
        remaining_capacity: Math.max(0, s.capacity - s.reserved_capacity),
      });
    }
  }

  const enrichedList = normalized.map((item) => {
    const ord = item.order ? orderMap.get(item.order.id) ?? item.order : null;
    const slot =
      ord?.production_slot_id ? slotMap.get(ord.production_slot_id) ?? null : null;
    return {
      ...item,
      order: ord,
      production_slot: slot,
    };
  });

  const searchTerm = queryParams.search?.toLowerCase();
  const filtered = enrichedList.filter((item) => {
    if (!searchTerm) return true;
    const matchOrder =
      item.order?.order_number.toLowerCase().includes(searchTerm) ?? false;
    const orderWithCust = item.order as
      | { customer?: { full_name?: string; email?: string; phone?: string | null } | null }
      | null;
    const matchCustomer =
      (orderWithCust?.customer?.full_name?.toLowerCase().includes(searchTerm) ??
        false) ||
      (orderWithCust?.customer?.email?.toLowerCase().includes(searchTerm) ??
        false) ||
      (orderWithCust?.customer?.phone?.toLowerCase().includes(searchTerm) ??
        false);
    const matchSpec =
      item.design_description.toLowerCase().includes(searchTerm) ||
      item.flavor_request.toLowerCase().includes(searchTerm) ||
      item.size_request.toLowerCase().includes(searchTerm);

    return matchOrder || matchCustomer || matchSpec;
  });

  const countsByStatus: Record<string, number> = {
    pending: 0,
    approved: 0,
    revision: 0,
    rejected: 0,
  };
  for (const row of allStatuses ?? []) {
    if (row.approval_status in countsByStatus) {
      countsByStatus[row.approval_status] += 1;
    }
  }

  res.json({
    success: true,
    data: {
      requests: filtered,
      counts_by_status: countsByStatus,
    },
  });
});

// POST /api/orders/custom/:customRequestId/review — Owner tinjau & beri penawaran/revisi/tolak (PRD §6.3)
export const reviewCustomCake = asyncHandler(async (req, res) => {
  const customRequestId = uuidSchema.parse(req.params.customRequestId);
  const input = reviewCustomCakeSchema.parse(req.body);
  const ownerId = req.user!.id;

  const { data: customReq, error: findErr } = await supabaseAdmin
    .from("custom_requests")
    .select(
      "id, order_item_id, approval_status, proposed_price, order_items ( id, order_id, quantity, orders ( id, order_number, customer_id, production_slot_id, pickup_date, pickup_time, order_status ) )"
    )
    .eq("id", customRequestId)
    .maybeSingle();

  if (findErr) throw new AppError(500, "Gagal memeriksa pengajuan Custom Cake.");
  if (!customReq) throw new AppError(404, "Pengajuan Custom Cake tidak ditemukan.");

  const orderItem = Array.isArray(customReq.order_items)
    ? customReq.order_items[0]
    : customReq.order_items;
  const order = orderItem
    ? Array.isArray(orderItem.orders)
      ? orderItem.orders[0]
      : orderItem.orders
    : null;

  if (!orderItem || !order) {
    throw new AppError(404, "Data pesanan Custom Cake tidak ditemukan.");
  }

  if (order.order_status !== "pending_confirmation") {
    throw new AppError(
      409,
      "Pengajuan ini tidak dapat ditinjau ulang karena pesanan sudah diproses, disetujui customer, atau dibatalkan."
    );
  }

  if (customReq.approval_status === "rejected") {
    throw new AppError(400, "Pengajuan yang sudah ditolak tidak dapat ditinjau ulang.");
  }

  const nowIso = new Date().toISOString();

  // Jika menyetujui, validasi slot produksi (jika ada atau ditugaskan Owner)
  let targetSlotId: string | null = order.production_slot_id;
  let updatedSchedule: { pickup_date: string; pickup_time: string } | null = null;

  if (input.production_slot_id !== undefined) {
    targetSlotId = input.production_slot_id;
  }

  if (input.decision === "approved" && targetSlotId) {
    const { data: slot, error: slotErr } = await supabaseAdmin
      .from("production_slots")
      .select("id, slot_date, start_time, capacity, reserved_capacity, is_available")
      .eq("id", targetSlotId)
      .maybeSingle();

    if (slotErr) throw new AppError(500, "Gagal memeriksa slot produksi.");
    if (!slot) throw new AppError(404, "Slot produksi yang dipilih tidak ditemukan.");
    if (!slot.is_available) {
      throw new AppError(400, "Slot produksi tersebut sedang ditutup.");
    }

    const remaining = slot.capacity - slot.reserved_capacity;
    if (remaining < orderItem.quantity) {
      throw new AppError(
        400,
        `Kapasitas slot produksi tersisa ${Math.max(0, remaining)}, tidak cukup untuk ${orderItem.quantity} kue.`
      );
    }

    updatedSchedule = {
      pickup_date: slot.slot_date,
      pickup_time: slot.start_time,
    };
  }

  if (input.decision === "approved") {
    const proposedPrice = Math.round(input.proposed_price!);
    const estimatedIso = input.estimated_completion_at
      ? new Date(input.estimated_completion_at).toISOString()
      : null;

    const { data: updatedCustom, error: updCustomErr } = await supabaseAdmin
      .from("custom_requests")
      .update({
        approval_status: "approved",
        proposed_price: proposedPrice,
        estimated_completion_at: estimatedIso,
        reviewed_by: ownerId,
        reviewed_at: nowIso,
      })
      .eq("id", customReq.id)
      .select()
      .single();

    if (updCustomErr || !updatedCustom) {
      throw new AppError(500, "Gagal menyimpan penawaran harga Custom Cake.");
    }

    if (input.production_slot_id !== undefined) {
      await supabaseAdmin
        .from("orders")
        .update({
          production_slot_id: targetSlotId,
          ...(updatedSchedule ?? {}),
          updated_at: nowIso,
        })
        .eq("id", order.id);
    }

    const priceFormatted = `Rp${proposedPrice.toLocaleString("id-ID")}`;
    await recordOrderStatusHistory({
      orderId: order.id,
      oldStatus: "pending_confirmation",
      newStatus: "pending_confirmation",
      changedBy: ownerId,
      notes: input.notes
        ? `Owner menyetujui Custom Cake dengan penawaran ${priceFormatted}/kue: ${input.notes}`
        : `Owner menyetujui Custom Cake dengan penawaran ${priceFormatted}/kue, menunggu persetujuan Customer`,
    });

    await recordAuditLog({
      actorId: ownerId,
      action: "custom_cake.approved",
      entityType: "custom_request",
      entityId: customReq.id,
      metadata: {
        order_id: order.id,
        order_number: order.order_number,
        proposed_price: proposedPrice,
        estimated_completion_at: estimatedIso,
        production_slot_id: targetSlotId,
      },
    });

    return res.json({
      success: true,
      message: "Penawaran harga Custom Cake berhasil dikirim ke Customer.",
      data: updatedCustom,
    });
  }

  if (input.decision === "revision") {
    const { data: updatedCustom, error: updCustomErr } = await supabaseAdmin
      .from("custom_requests")
      .update({
        approval_status: "revision",
        proposed_price: null,
        estimated_completion_at: null,
        reviewed_by: ownerId,
        reviewed_at: nowIso,
      })
      .eq("id", customReq.id)
      .select()
      .single();

    if (updCustomErr || !updatedCustom) {
      throw new AppError(500, "Gagal menyimpan permintaan revisi Custom Cake.");
    }

    await recordOrderStatusHistory({
      orderId: order.id,
      oldStatus: "pending_confirmation",
      newStatus: "pending_confirmation",
      changedBy: ownerId,
      notes: `Owner meminta revisi Custom Cake: ${input.notes!.trim()}`,
    });

    await recordAuditLog({
      actorId: ownerId,
      action: "custom_cake.revision_requested",
      entityType: "custom_request",
      entityId: customReq.id,
      metadata: {
        order_id: order.id,
        order_number: order.order_number,
        notes: input.notes!.trim(),
      },
    });

    return res.json({
      success: true,
      message: "Permintaan revisi Custom Cake berhasil dikirim ke Customer.",
      data: updatedCustom,
    });
  }

  // decision === "rejected"
  const { data: rejectedCustom, error: rejErr } = await supabaseAdmin
    .from("custom_requests")
    .update({
      approval_status: "rejected",
      proposed_price: null,
      estimated_completion_at: null,
      reviewed_by: ownerId,
      reviewed_at: nowIso,
    })
    .eq("id", customReq.id)
    .select()
    .single();

  if (rejErr || !rejectedCustom) {
    throw new AppError(500, "Gagal menyimpan penolakan Custom Cake.");
  }

  // Batalkan order agar tidak menggantung (belum ada reservasi stok/slot yang dikunci)
  await supabaseAdmin
    .from("orders")
    .update({
      order_status: "cancelled",
      updated_at: nowIso,
    })
    .eq("id", order.id)
    .eq("order_status", "pending_confirmation");

  await recordOrderStatusHistory({
    orderId: order.id,
    oldStatus: "pending_confirmation",
    newStatus: "cancelled",
    changedBy: ownerId,
    notes: `Pengajuan Custom Cake ditolak Owner: ${input.notes!.trim()}`,
  });

  await recordAuditLog({
    actorId: ownerId,
    action: "custom_cake.rejected",
    entityType: "custom_request",
    entityId: customReq.id,
    metadata: {
      order_id: order.id,
      order_number: order.order_number,
      reason: input.notes!.trim(),
    },
  });

  res.json({
    success: true,
    message: "Pengajuan Custom Cake ditolak beserta alasannya.",
    data: rejectedCustom,
  });
});

/* ---------- Handler Customer: Kirim Revisi Custom Cake ---------- */

// PATCH /api/orders/custom/:customRequestId/revise — Customer perbarui desain setelah diminta revisi
export const reviseCustomCakeOrder = asyncHandler(async (req, res) => {
  const customRequestId = uuidSchema.parse(req.params.customRequestId);
  const input = reviseCustomCakeSchema.parse(req.body);
  const customerId = req.user!.id;

  const { data: customReq, error: findErr } = await supabaseAdmin
    .from("custom_requests")
    .select(
      "id, order_item_id, approval_status, order_items ( id, order_id, orders ( id, customer_id, order_status ) )"
    )
    .eq("id", customRequestId)
    .maybeSingle();

  if (findErr) throw new AppError(500, "Gagal memeriksa pengajuan Custom Cake.");
  if (!customReq) throw new AppError(404, "Pengajuan Custom Cake tidak ditemukan.");

  const orderItem = Array.isArray(customReq.order_items)
    ? customReq.order_items[0]
    : customReq.order_items;
  const order = orderItem
    ? Array.isArray(orderItem.orders)
      ? orderItem.orders[0]
      : orderItem.orders
    : null;

  if (!orderItem || !order) {
    throw new AppError(404, "Data pesanan Custom Cake tidak ditemukan.");
  }
  if (order.customer_id !== customerId) {
    throw new AppError(403, "Anda tidak memiliki akses ke pengajuan ini.");
  }
  if (order.order_status !== "pending_confirmation") {
    throw new AppError(400, "Pesanan tidak lagi dalam tahap peninjauan.");
  }
  if (customReq.approval_status !== "revision") {
    throw new AppError(
      400,
      "Revisi hanya dapat dikirim jika Owner meminta revisi."
    );
  }

  const nowIso = new Date().toISOString();

  await supabaseAdmin
    .from("custom_requests")
    .update({
      design_description: input.design_description,
      flavor_request: input.flavor_request,
      size_request: input.size_request,
      reference_image_url: input.reference_image_url ?? null,
      approval_status: "pending",
      reviewed_by: null,
      reviewed_at: null,
    })
    .eq("id", customReq.id);

  await supabaseAdmin
    .from("order_items")
    .update({
      quantity: input.quantity,
      variant_snapshot: {
        size_request: input.size_request,
        flavor_request: input.flavor_request,
      },
      item_notes: input.notes ?? null,
    })
    .eq("id", orderItem.id);

  await supabaseAdmin
    .from("orders")
    .update({
      notes: input.notes ?? null,
      updated_at: nowIso,
    })
    .eq("id", order.id);

  await recordOrderStatusHistory({
    orderId: order.id,
    oldStatus: "pending_confirmation",
    newStatus: "pending_confirmation",
    changedBy: customerId,
    notes: "Customer mengirimkan revisi spesifikasi Custom Cake untuk ditinjau ulang Owner",
  });

  const { data: fullOrder } = await supabaseAdmin
    .from("orders")
    .select(ORDER_DETAIL_SELECT)
    .eq("id", order.id)
    .single();

  res.json({
    success: true,
    message: "Revisi Custom Cake berhasil dikirim untuk ditinjau ulang oleh Owner.",
    data: fullOrder,
  });
});
