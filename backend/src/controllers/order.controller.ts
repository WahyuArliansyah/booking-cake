import crypto from "node:crypto";
import { z } from "zod";
import { env } from "../config/env";
import { supabaseAdmin } from "../config/supabase";
import { detectImageExtension } from "../middleware/upload.middleware";
import {
  calculateDpBreakdown,
  computeReservationExpiry,
  generateOrderNumber,
  recordOrderStatusHistory,
  releaseProductionSlot,
  releaseReservationsForCancelledOrder,
  releaseVariantStock,
  reserveProductionSlot,
  reserveVariantStock,
} from "../services/order.service";
import { AppError } from "../utils/app-error";
import { asyncHandler } from "../utils/async-handler";

/* ---------- Schema Validasi ---------- */

const uuidSchema = z.string().uuid("Format ID tidak valid");
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

const isValidCalendarDate = (value: string): boolean => {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
};

const normalizeTime = (value: string): string =>
  value.length === 5 ? `${value}:00` : value;

const pickupDateSchema = z
  .string()
  .trim()
  .refine(isValidCalendarDate, "Format tanggal pengambilan tidak valid (YYYY-MM-DD)");

const pickupTimeSchema = z
  .string()
  .trim()
  .regex(TIME_RE, "Format jam pengambilan tidak valid (contoh: 10:00)")
  .transform(normalizeTime);

const standardOrderItemSchema = z.object({
  product_id: z.string().uuid("ID produk tidak valid"),
  variant_id: z.string().uuid("ID varian tidak valid"),
  order_type: z.enum(["ready_stock", "preorder"]),
  quantity: z
    .number({ message: "Jumlah harus berupa angka" })
    .int("Jumlah harus bilangan bulat")
    .min(1, "Jumlah minimal 1"),
  item_notes: z.string().trim().max(300, "Catatan item maksimal 300 karakter").optional(),
});

const createStandardOrderSchema = z.object({
  items: z
    .array(standardOrderItemSchema)
    .min(1, "Minimal harus ada 1 item pesanan")
    .max(20, "Maksimal 20 item per pesanan"),
  production_slot_id: z.string().uuid("Slot produksi tidak valid").optional(),
  pickup_date: pickupDateSchema.optional(),
  pickup_time: pickupTimeSchema.optional(),
  notes: z.string().trim().max(500, "Catatan pesanan maksimal 500 karakter").optional(),
});

const createCustomOrderSchema = z.object({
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
    .min(1, "Jumlah minimal 1")
    .default(1),
  reference_image_url: z.string().trim().max(1000).nullable().optional(),
  production_slot_id: z.string().uuid("Slot produksi tidak valid").optional(),
  pickup_date: pickupDateSchema.optional(),
  pickup_time: pickupTimeSchema.optional(),
  notes: z.string().trim().max(500, "Catatan pesanan maksimal 500 karakter").optional(),
});

const cancelOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Alasan pembatalan minimal 3 karakter")
    .max(300, "Alasan pembatalan maksimal 300 karakter")
    .optional(),
});

const ORDER_DETAIL_SELECT = `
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

/* ---------- Helper Lookup Slot ---------- */

async function resolvePickupSchedule(params: {
  productionSlotId?: string;
  pickupDate?: string;
  pickupTime?: string;
  requireSlot: boolean;
}) {
  if (params.productionSlotId) {
    const { data: slot, error } = await supabaseAdmin
      .from("production_slots")
      .select("id, slot_date, start_time, end_time, capacity, reserved_capacity, is_available")
      .eq("id", params.productionSlotId)
      .maybeSingle();

    if (error) throw new AppError(500, "Gagal memeriksa slot produksi.");
    if (!slot) throw new AppError(404, "Slot produksi tidak ditemukan.");
    if (!slot.is_available) {
      throw new AppError(400, "Slot produksi yang dipilih sedang ditutup.");
    }

    return {
      production_slot_id: slot.id as string,
      pickup_date: slot.slot_date as string,
      pickup_time: slot.start_time as string,
      slot,
    };
  }

  if (params.requireSlot) {
    throw new AppError(
      400,
      "Pesanan Pre-order wajib memilih slot produksi dan tanggal pengambilan."
    );
  }

  if (!params.pickupDate || !params.pickupTime) {
    throw new AppError(
      400,
      "Tanggal dan jam pengambilan wajib diisi."
    );
  }

  return {
    production_slot_id: null,
    pickup_date: params.pickupDate,
    pickup_time: params.pickupTime,
    slot: null,
  };
}

/* ---------- Handler Transaksi Customer ---------- */

// POST /api/orders — Buat pesanan Ready Stock dan/atau Pre-order
export const createStandardOrder = asyncHandler(async (req, res) => {
  const input = createStandardOrderSchema.parse(req.body);
  const customerId = req.user!.id;

  const productIds = [...new Set(input.items.map((i) => i.product_id))];
  const variantIds = [...new Set(input.items.map((i) => i.variant_id))];

  // Ambil produk & varian terbaru langsung dari DB (cegah manipulasi harga/produk nonaktif)
  const [{ data: products, error: prodErr }, { data: variants, error: varErr }] =
    await Promise.all([
      supabaseAdmin
        .from("products")
        .select("id, name, base_price, is_preorder_available, is_active, categories ( is_active )")
        .in("id", productIds),
      supabaseAdmin
        .from("product_variants")
        .select("id, product_id, variant_name, size, flavor, additional_price, stock_quantity, is_active")
        .in("id", variantIds),
    ]);

  if (prodErr || varErr) {
    throw new AppError(500, "Gagal memvalidasi data produk dan varian.");
  }

  const productMap = new Map((products ?? []).map((p) => [p.id, p]));
  const variantMap = new Map((variants ?? []).map((v) => [v.id, v]));

  // Validasi setiap item & hitung total di backend (PRD §14.3 & §15 No. 9, 20)
  const readyStockQtyByVariant = new Map<string, number>();
  let totalPreorderQty = 0;

  interface PreparedItem {
    product_id: string;
    variant_id: string;
    order_type: "ready_stock" | "preorder";
    product_name_snapshot: string;
    variant_snapshot: Record<string, unknown>;
    quantity: number;
    unit_price: number;
    subtotal: number;
    item_notes: string | null;
  }

  const preparedItems: PreparedItem[] = [];
  let orderSubtotal = 0;

  for (const item of input.items) {
    const product = productMap.get(item.product_id);
    if (!product || !product.is_active) {
      throw new AppError(400, "Ada produk yang tidak ditemukan atau sudah tidak aktif.");
    }

    const category = Array.isArray(product.categories)
      ? product.categories[0]
      : product.categories;
    if (category && !category.is_active) {
      throw new AppError(400, `Kategori produk "${product.name}" sedang tidak aktif.`);
    }

    const variant = variantMap.get(item.variant_id);
    if (!variant || !variant.is_active || variant.product_id !== product.id) {
      throw new AppError(400, `Varian untuk produk "${product.name}" tidak valid atau tidak aktif.`);
    }

    if (item.order_type === "preorder") {
      if (!product.is_preorder_available) {
        throw new AppError(400, `Produk "${product.name}" belum mengaktifkan opsi Pre-order.`);
      }
      totalPreorderQty += item.quantity;
    } else {
      const nextQty = (readyStockQtyByVariant.get(variant.id) ?? 0) + item.quantity;
      readyStockQtyByVariant.set(variant.id, nextQty);
    }

    const unitPrice = Number(product.base_price) + Number(variant.additional_price);
    const itemSubtotal = unitPrice * item.quantity;
    orderSubtotal += itemSubtotal;

    preparedItems.push({
      product_id: product.id,
      variant_id: variant.id,
      order_type: item.order_type,
      product_name_snapshot: product.name,
      variant_snapshot: {
        variant_name: variant.variant_name,
        size: variant.size,
        flavor: variant.flavor,
        additional_price: Number(variant.additional_price),
      },
      quantity: item.quantity,
      unit_price: unitPrice,
      subtotal: itemSubtotal,
      item_notes: item.item_notes ?? null,
    });
  }

  // Validasi awal stok Ready Stock sebelum mengunci di RPC
  for (const [variantId, neededQty] of readyStockQtyByVariant.entries()) {
    const variant = variantMap.get(variantId)!;
    if (variant.stock_quantity < neededQty) {
      throw new AppError(
        400,
        `Stok Ready Stock untuk varian "${variant.variant_name}" hanya tersisa ${variant.stock_quantity} buah.`
      );
    }
  }

  // Validasi jadwal pengambilan & slot produksi
  const schedule = await resolvePickupSchedule({
    productionSlotId: input.production_slot_id,
    pickupDate: input.pickup_date,
    pickupTime: input.pickup_time,
    requireSlot: totalPreorderQty > 0,
  });

  if (totalPreorderQty > 0 && schedule.slot) {
    const remaining = schedule.slot.capacity - schedule.slot.reserved_capacity;
    if (remaining < totalPreorderQty) {
      throw new AppError(
        400,
        `Kapasitas produksi pada slot yang dipilih hanya tersisa ${Math.max(0, remaining)}. Silakan pilih tanggal atau slot lain.`
      );
    }
  }

  // ---------- Langkah Kritis: Reservasi Atomik Stok & Kapasitas ----------
  const reservedVariants: Array<{ variantId: string; qty: number }> = [];
  let reservedSlotQty = 0;

  const rollbackReservations = async () => {
    for (const r of reservedVariants) {
      await releaseVariantStock(r.variantId, r.qty);
    }
    if (schedule.production_slot_id && reservedSlotQty > 0) {
      await releaseProductionSlot(schedule.production_slot_id, reservedSlotQty);
    }
  };

  try {
    for (const [variantId, neededQty] of readyStockQtyByVariant.entries()) {
      await reserveVariantStock(variantId, neededQty);
      reservedVariants.push({ variantId, qty: neededQty });
    }

    if (totalPreorderQty > 0 && schedule.production_slot_id) {
      await reserveProductionSlot(schedule.production_slot_id, totalPreorderQty);
      reservedSlotQty = totalPreorderQty;
    }

    const pricing = calculateDpBreakdown(orderSubtotal);
    const orderNumber = generateOrderNumber();
    const reservationExpiresAt = computeReservationExpiry();

    const { data: order, error: orderErr } = await supabaseAdmin
      .from("orders")
      .insert({
        order_number: orderNumber,
        customer_id: customerId,
        production_slot_id: schedule.production_slot_id,
        pickup_date: schedule.pickup_date,
        pickup_time: schedule.pickup_time,
        notes: input.notes ?? null,
        subtotal: orderSubtotal,
        total_amount: pricing.total_amount,
        dp_amount: pricing.dp_amount,
        remaining_amount: pricing.remaining_amount,
        order_status: "pending_payment",
        reservation_expires_at: reservationExpiresAt,
      })
      .select("id")
      .single();

    if (orderErr || !order) {
      throw new AppError(500, "Gagal membuat data pesanan.");
    }

    const itemsToInsert = preparedItems.map((item) => ({
      ...item,
      order_id: order.id,
    }));

    const { error: itemsErr } = await supabaseAdmin
      .from("order_items")
      .insert(itemsToInsert);

    if (itemsErr) {
      await supabaseAdmin.from("orders").delete().eq("id", order.id);
      throw new AppError(500, "Gagal menyimpan item pesanan.");
    }

    await recordOrderStatusHistory({
      orderId: order.id,
      oldStatus: null,
      newStatus: "pending_payment",
      changedBy: customerId,
      notes: "Pesanan dibuat, menunggu pembayaran DP 50%",
    });

    const { data: fullOrder } = await supabaseAdmin
      .from("orders")
      .select(ORDER_DETAIL_SELECT)
      .eq("id", order.id)
      .single();

    res.status(201).json({
      success: true,
      message: "Pesanan berhasil dibuat. Silakan selesaikan pembayaran DP 50%.",
      data: fullOrder,
    });
  } catch (err) {
    await rollbackReservations();
    throw err;
  }
});

// POST /api/orders/custom-reference — Upload referensi gambar Custom Cake ke Storage
export const uploadCustomReference = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError(400, "File gambar referensi wajib diunggah (field: image).");
  }

  const ext = detectImageExtension(req.file.buffer, req.file.mimetype);
  if (!ext) {
    throw new AppError(400, "Format gambar referensi harus JPG, PNG, atau WebP.");
  }

  const storagePath = `custom/${req.user!.id}/${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await supabaseAdmin.storage
    .from(env.SUPABASE_CUSTOM_BUCKET)
    .upload(storagePath, req.file.buffer, {
      contentType: req.file.mimetype,
      upsert: false,
    });

  if (uploadError) {
    throw new AppError(
      500,
      `Gagal mengunggah referensi gambar: ${uploadError.message}`
    );
  }

  // Buat signed URL berbatas waktu (7 hari) untuk bucket privat, atau fallback ke public URL
  const { data: signedData } = await supabaseAdmin.storage
    .from(env.SUPABASE_CUSTOM_BUCKET)
    .createSignedUrl(storagePath, 60 * 60 * 24 * 7);

  const { data: publicData } = supabaseAdmin.storage
    .from(env.SUPABASE_CUSTOM_BUCKET)
    .getPublicUrl(storagePath);

  res.status(201).json({
    success: true,
    message: "Referensi gambar berhasil diunggah.",
    data: {
      path: storagePath,
      url: signedData?.signedUrl ?? publicData.publicUrl,
    },
  });
});

// POST /api/orders/custom — Pengajuan Custom Cake oleh Customer (PRD §6.3)
export const createCustomCakeOrder = asyncHandler(async (req, res) => {
  const input = createCustomOrderSchema.parse(req.body);
  const customerId = req.user!.id;

  const schedule = await resolvePickupSchedule({
    productionSlotId: input.production_slot_id,
    pickupDate: input.pickup_date,
    pickupTime: input.pickup_time,
    requireSlot: false,
  });

  const orderNumber = generateOrderNumber();

  // Custom Cake belum memiliki harga sebelum ditinjau Owner (PRD §6.3)
  const { data: order, error: orderErr } = await supabaseAdmin
    .from("orders")
    .insert({
      order_number: orderNumber,
      customer_id: customerId,
      production_slot_id: schedule.production_slot_id,
      pickup_date: schedule.pickup_date,
      pickup_time: schedule.pickup_time,
      notes: input.notes ?? null,
      subtotal: 0,
      total_amount: 0,
      dp_amount: 0,
      remaining_amount: 0,
      order_status: "pending_confirmation",
      reservation_expires_at: null,
    })
    .select("id")
    .single();

  if (orderErr || !order) {
    throw new AppError(500, "Gagal membuat pengajuan Custom Cake.");
  }

  const { data: orderItem, error: itemErr } = await supabaseAdmin
    .from("order_items")
    .insert({
      order_id: order.id,
      product_id: null,
      variant_id: null,
      order_type: "custom",
      product_name_snapshot: "Custom Cake",
      variant_snapshot: {
        size_request: input.size_request,
        flavor_request: input.flavor_request,
      },
      quantity: input.quantity,
      unit_price: 0,
      subtotal: 0,
      item_notes: input.notes ?? null,
    })
    .select("id")
    .single();

  if (itemErr || !orderItem) {
    await supabaseAdmin.from("orders").delete().eq("id", order.id);
    throw new AppError(500, "Gagal menyimpan detail item Custom Cake.");
  }

  const { error: customErr } = await supabaseAdmin.from("custom_requests").insert({
    order_item_id: orderItem.id,
    design_description: input.design_description,
    flavor_request: input.flavor_request,
    size_request: input.size_request,
    reference_image_url: input.reference_image_url ?? null,
    approval_status: "pending",
  });

  if (customErr) {
    await supabaseAdmin.from("order_items").delete().eq("id", orderItem.id);
    await supabaseAdmin.from("orders").delete().eq("id", order.id);
    throw new AppError(500, "Gagal menyimpan permintaan Custom Cake.");
  }

  await recordOrderStatusHistory({
    orderId: order.id,
    oldStatus: null,
    newStatus: "pending_confirmation",
    changedBy: customerId,
    notes: "Pengajuan Custom Cake dikirim, menunggu peninjauan Owner",
  });

  const { data: fullOrder } = await supabaseAdmin
    .from("orders")
    .select(ORDER_DETAIL_SELECT)
    .eq("id", order.id)
    .single();

  res.status(201).json({
    success: true,
    message:
      "Pengajuan Custom Cake berhasil dikirim dan sedang menunggu peninjauan Owner.",
    data: fullOrder,
  });
});

// POST /api/orders/custom/:customRequestId/accept — Customer setujui penawaran harga Owner
export const acceptCustomQuotation = asyncHandler(async (req, res) => {
  const customRequestId = uuidSchema.parse(req.params.customRequestId);
  const customerId = req.user!.id;

  const { data: customReq, error: findErr } = await supabaseAdmin
    .from("custom_requests")
    .select(
      "id, order_item_id, proposed_price, approval_status, order_items ( id, order_id, quantity, orders ( id, customer_id, production_slot_id, order_status ) )"
    )
    .eq("id", customRequestId)
    .maybeSingle();

  if (findErr) throw new AppError(500, "Gagal memeriksa penawaran Custom Cake.");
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
    throw new AppError(403, "Anda tidak memiliki akses ke penawaran ini.");
  }
  if (customReq.approval_status !== "approved" || !customReq.proposed_price) {
    throw new AppError(
      400,
      "Penawaran harga belum disetujui Owner atau harga belum ditetapkan."
    );
  }
  if (order.order_status !== "pending_confirmation") {
    throw new AppError(400, "Penawaran ini sudah diproses sebelumnya.");
  }

  // Jika memilih slot produksi, reservasi kapasitas atomik sekarang
  if (order.production_slot_id) {
    await reserveProductionSlot(order.production_slot_id, orderItem.quantity);
  }

  const unitPrice = Number(customReq.proposed_price);
  const subtotal = unitPrice * orderItem.quantity;
  const pricing = calculateDpBreakdown(subtotal);
  const reservationExpiresAt = computeReservationExpiry();

  try {
    await supabaseAdmin
      .from("order_items")
      .update({ unit_price: unitPrice, subtotal })
      .eq("id", orderItem.id);

    const { error: updateOrderErr } = await supabaseAdmin
      .from("orders")
      .update({
        subtotal,
        total_amount: pricing.total_amount,
        dp_amount: pricing.dp_amount,
        remaining_amount: pricing.remaining_amount,
        order_status: "pending_payment",
        reservation_expires_at: reservationExpiresAt,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id)
      .eq("order_status", "pending_confirmation");

    if (updateOrderErr) {
      throw new AppError(500, "Gagal mengonfirmasi persetujuan penawaran.");
    }

    await recordOrderStatusHistory({
      orderId: order.id,
      oldStatus: "pending_confirmation",
      newStatus: "pending_payment",
      changedBy: customerId,
      notes: "Customer menyetujui penawaran harga Custom Cake, siap pembayaran DP 50%",
    });

    const { data: fullOrder } = await supabaseAdmin
      .from("orders")
      .select(ORDER_DETAIL_SELECT)
      .eq("id", order.id)
      .single();

    res.json({
      success: true,
      message: "Penawaran disetujui. Silakan lanjutkan pembayaran DP 50%.",
      data: fullOrder,
    });
  } catch (err) {
    if (order.production_slot_id) {
      await releaseProductionSlot(order.production_slot_id, orderItem.quantity);
    }
    throw err;
  }
});

/* ---------- Handler Baca & Batalkan Pesanan ---------- */

// GET /api/orders/my — Daftar riwayat pesanan milik Customer yang login
export const listMyOrders = asyncHandler(async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from("orders")
    .select(ORDER_DETAIL_SELECT)
    .eq("customer_id", req.user!.id)
    .order("created_at", { ascending: false });

  if (error) throw new AppError(500, "Gagal memuat riwayat pesanan Anda.");

  res.json({ success: true, data: data ?? [] });
});

// GET /api/orders/:id — Ringkasan & detail 1 pesanan (cek kepemilikan untuk Customer)
export const getOrderDetail = asyncHandler(async (req, res) => {
  const orderId = uuidSchema.parse(req.params.id);

  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .select(ORDER_DETAIL_SELECT)
    .eq("id", orderId)
    .maybeSingle();

  if (error) throw new AppError(500, "Gagal memuat detail pesanan.");
  if (!order) throw new AppError(404, "Pesanan tidak ditemukan.");

  if (req.user!.role === "customer" && order.customer_id !== req.user!.id) {
    throw new AppError(403, "Anda tidak dapat mengakses pesanan pengguna lain.");
  }

  res.json({ success: true, data: order });
});

// POST /api/orders/:id/cancel — Customer membatalkan pesanan sebelum produksi (PRD §8.2)
export const cancelMyOrder = asyncHandler(async (req, res) => {
  const orderId = uuidSchema.parse(req.params.id);
  const { reason } = cancelOrderSchema.parse(req.body ?? {});

  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .select("id, customer_id, order_status")
    .eq("id", orderId)
    .maybeSingle();

  if (error) throw new AppError(500, "Gagal memeriksa pesanan.");
  if (!order) throw new AppError(404, "Pesanan tidak ditemukan.");
  if (order.customer_id !== req.user!.id) {
    throw new AppError(403, "Anda tidak dapat membatalkan pesanan pengguna lain.");
  }

  const cancellable = ["pending_payment", "pending_confirmation"];
  if (!cancellable.includes(order.order_status)) {
    throw new AppError(
      400,
      "Pesanan yang sudah dikonfirmasi/diproses tidak dapat dibatalkan otomatis. Silakan hubungi toko."
    );
  }

  const released = await releaseReservationsForCancelledOrder(
    order.id,
    cancellable,
    req.user!.id,
    reason ? `Dibatalkan customer: ${reason}` : "Dibatalkan oleh customer"
  );

  if (!released) {
    throw new AppError(409, "Status pesanan sudah berubah sebelum pembatalan selesai.");
  }

  res.json({
    success: true,
    message: "Pesanan berhasil dibatalkan dan reservasi stok/kapasitas telah dilepas.",
  });
});

// POST /api/orders/release-expired — Lepas seluruh reservasi pending_payment yang kedaluwarsa (Staff/Owner)
export const releaseExpiredOrders = asyncHandler(async (req, res) => {
  const nowIso = new Date().toISOString();

  const { data: expiredOrders, error } = await supabaseAdmin
    .from("orders")
    .select("id")
    .eq("order_status", "pending_payment")
    .not("reservation_expires_at", "is", null)
    .lte("reservation_expires_at", nowIso);

  if (error) {
    throw new AppError(500, "Gagal memeriksa pesanan yang kedaluwarsa.");
  }

  let releasedCount = 0;
  for (const row of expiredOrders ?? []) {
    const released = await releaseReservationsForCancelledOrder(
      row.id,
      ["pending_payment"],
      req.user!.id,
      "Reservasi kedaluwarsa karena batas waktu pembayaran DP terlewati"
    );
    if (released) releasedCount += 1;
  }

  res.json({
    success: true,
    message: `${releasedCount} pesanan kedaluwarsa berhasil dilepas.`,
    data: { released_count: releasedCount },
  });
});
