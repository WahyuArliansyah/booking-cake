import { z } from "zod";
import { supabaseAdmin } from "../config/supabase";
import {
  attachCustomerProfiles,
  recordOrderStatusHistory,
  releaseReservationsForCancelledOrder,
} from "../services/order.service";
import {
  buildSimulationInstructions,
  generatePaymentReference,
  listPaymentsByOrder,
  summarizeOrderPayments,
  type PaymentMethod,
  type PaymentRow,
} from "../services/payment.service";
import { getStoreSettings } from "../services/settings.service";
import { AppError } from "../utils/app-error";
import { asyncHandler } from "../utils/async-handler";
import { recordAuditLog } from "../utils/audit-log";

/* ---------- Schema Validasi ---------- */

const uuidSchema = z.string().uuid("Format ID tidak valid");
const paymentMethodSchema = z.enum(["bank", "va", "cash"], {
  message: "Metode pembayaran harus bank, va, atau cash",
});

const initiatePaymentSchema = z.object({
  order_id: z.string().uuid("ID pesanan tidak valid"),
  payment_method: paymentMethodSchema,
});

const simulatePaymentSchema = z.object({
  outcome: z.enum(["paid", "failed"]).default("paid"),
});

const correctPaymentSchema = z.object({
  new_status: z.enum(["failed", "refunded"], {
    message: "Status koreksi hanya boleh failed atau refunded",
  }),
  reason: z
    .string()
    .trim()
    .min(5, "Alasan koreksi minimal 5 karakter")
    .max(300, "Alasan koreksi maksimal 300 karakter"),
});

const listManagePaymentsQuerySchema = z.object({
  status: z.enum(["pending", "paid", "failed", "refunded"]).optional(),
  method: paymentMethodSchema.optional(),
  type: z.enum(["dp", "final"]).optional(),
  search: z.string().trim().max(100).optional(),
});

/* ---------- Helper Internal ---------- */

interface OrderPaymentContext {
  id: string;
  order_number: string;
  customer_id: string;
  order_status: string;
  total_amount: number;
  dp_amount: number;
  remaining_amount: number;
  reservation_expires_at: string | null;
}

async function fetchOrderContext(orderId: string): Promise<OrderPaymentContext> {
  const { data, error } = await supabaseAdmin
    .from("orders")
    .select(
      "id, order_number, customer_id, order_status, total_amount, dp_amount, remaining_amount, reservation_expires_at"
    )
    .eq("id", orderId)
    .maybeSingle();

  if (error) throw new AppError(500, "Gagal memeriksa data pesanan.");
  if (!data) throw new AppError(404, "Pesanan tidak ditemukan.");
  return data as OrderPaymentContext;
}

function isReservationExpired(order: OrderPaymentContext): boolean {
  if (!order.reservation_expires_at) return false;
  return new Date(order.reservation_expires_at).getTime() <= Date.now();
}

async function ensureNotExpiredOrRelease(
  order: OrderPaymentContext,
  actorId: string
): Promise<void> {
  if (order.order_status !== "pending_payment") return;
  if (!isReservationExpired(order)) return;

  await releaseReservationsForCancelledOrder(
    order.id,
    ["pending_payment"],
    actorId,
    "Reservasi kedaluwarsa sebelum pembayaran DP diselesaikan"
  );

  throw new AppError(
    409,
    "Batas waktu reservasi 30 menit telah berakhir dan pesanan dibatalkan otomatis. Silakan buat pesanan baru."
  );
}

/* ---------- Handler Pembayaran ---------- */

// GET /api/payments/manage — Daftar seluruh transaksi pembayaran untuk verifikasi Cashier & Owner
export const listManagePayments = asyncHandler(async (req, res) => {
  const queryParams = listManagePaymentsQuerySchema.parse(req.query);

  let dbQuery = supabaseAdmin
    .from("payments")
    .select(
      `
      id,
      order_id,
      payment_type,
      payment_method,
      amount,
      payment_status,
      reference_number,
      verified_by,
      paid_at,
      created_at,
      orders (
        id,
        order_number,
        customer_id,
        order_status,
        pickup_date,
        pickup_time,
        total_amount,
        dp_amount,
        remaining_amount
      )
    `
    )
    .order("created_at", { ascending: false });

  if (queryParams.status) {
    dbQuery = dbQuery.eq("payment_status", queryParams.status);
  }
  if (queryParams.method) {
    dbQuery = dbQuery.eq("payment_method", queryParams.method);
  }
  if (queryParams.type) {
    dbQuery = dbQuery.eq("payment_type", queryParams.type);
  }

  const { data: rows, error } = await dbQuery;
  if (error) {
    throw new AppError(500, "Gagal memuat daftar pembayaran.");
  }

  const normalized = (rows ?? []).map((row) => {
    const orderObj = Array.isArray(row.orders) ? row.orders[0] : row.orders;
    return {
      ...row,
      orders: orderObj ?? null,
    };
  });

  const orderContexts = normalized
    .map((r) => r.orders)
    .filter((o): o is NonNullable<typeof o> => Boolean(o));

  const enrichedOrders = await attachCustomerProfiles(orderContexts);
  const orderWithCustomerMap = new Map(enrichedOrders.map((o) => [o.id, o]));

  const withCustomers = normalized.map((row) => ({
    ...row,
    order: row.orders ? orderWithCustomerMap.get(row.orders.id) ?? row.orders : null,
    orders: undefined,
  }));

  const searchTerm = queryParams.search?.toLowerCase();
  const filtered = withCustomers.filter((item) => {
    if (!searchTerm) return true;
    const matchRef = item.reference_number?.toLowerCase().includes(searchTerm) ?? false;
    const matchOrder =
      item.order?.order_number?.toLowerCase().includes(searchTerm) ?? false;
    const orderWithCust = item.order as
      | { customer?: { full_name?: string; email?: string } | null }
      | null;
    const matchCustomer =
      orderWithCust?.customer?.full_name?.toLowerCase().includes(searchTerm) ?? false;
    return matchRef || matchOrder || matchCustomer;
  });

  res.json({
    success: true,
    data: filtered,
  });
});

// GET /api/payments/order/:orderId — Ringkasan pembayaran, instruksi & riwayat transaksi order
export const getOrderPaymentSummary = asyncHandler(async (req, res) => {
  const orderId = uuidSchema.parse(req.params.orderId);
  const order = await fetchOrderContext(orderId);

  if (req.user!.role === "customer" && order.customer_id !== req.user!.id) {
    throw new AppError(403, "Anda tidak memiliki akses ke data pembayaran pesanan ini.");
  }

  const payments = await listPaymentsByOrder(order.id);
  const summary = summarizeOrderPayments({
    totalAmount: Number(order.total_amount),
    dpAmount: Number(order.dp_amount),
    remainingAmount: Number(order.remaining_amount),
    payments,
  });

  // Self-heal jika pembayaran DP sudah berstatus paid namun status order masih tertinggal di pending_payment
  let resolvedOrderStatus = order.order_status;
  let resolvedExpiresAt = order.reservation_expires_at;
  if (summary.dp_paid && order.order_status === "pending_payment") {
    const nowIso = new Date().toISOString();
    const { data: syncedOrder } = await supabaseAdmin
      .from("orders")
      .update({
        order_status: "pending_confirmation",
        reservation_expires_at: null,
        updated_at: nowIso,
      })
      .eq("id", order.id)
      .eq("order_status", "pending_payment")
      .select("order_status, reservation_expires_at")
      .maybeSingle();

    if (syncedOrder) {
      resolvedOrderStatus = syncedOrder.order_status;
      resolvedExpiresAt = syncedOrder.reservation_expires_at;
    }
  }

  const activePending = [...payments]
    .reverse()
    .find((p) => p.payment_status === "pending");

  const storeSettings = activePending ? await getStoreSettings() : null;
  const instructions = activePending
    ? buildSimulationInstructions({
        method: activePending.payment_method,
        orderId: order.id,
        orderNumber: order.order_number,
        amount: Number(activePending.amount),
        referenceNumber: activePending.reference_number,
        bankName: storeSettings?.simulation_bank_name,
        accountNumber: storeSettings?.simulation_account_number,
        accountHolder: storeSettings?.simulation_account_holder,
        storeName: storeSettings?.store_name,
      })
    : null;

  res.json({
    success: true,
    data: {
      order_id: order.id,
      order_number: order.order_number,
      order_status: resolvedOrderStatus,
      reservation_expires_at: resolvedExpiresAt,
      is_reservation_expired: resolvedExpiresAt
        ? new Date(resolvedExpiresAt).getTime() <= Date.now()
        : false,
      summary,
      active_pending_payment: activePending ?? null,
      instructions,
      payments,
    },
  });
});

// POST /api/payments/dp — Customer memilih metode pembayaran DP 50% (PRD §7.1–7.4)
export const initiateDpPayment = asyncHandler(async (req, res) => {
  const input = initiatePaymentSchema.parse(req.body);
  const customerId = req.user!.id;

  const order = await fetchOrderContext(input.order_id);
  if (order.customer_id !== customerId) {
    throw new AppError(403, "Anda tidak dapat membayar pesanan milik pengguna lain.");
  }

  if (order.order_status !== "pending_payment") {
    throw new AppError(
      400,
      "Pembayaran DP hanya dapat dilakukan untuk pesanan yang berstatus Menunggu Pembayaran DP."
    );
  }

  if (Number(order.dp_amount) <= 0) {
    throw new AppError(
      400,
      "Nominal DP belum tersedia. Untuk Custom Cake, tunggu penawaran harga dan setujui terlebih dahulu."
    );
  }

  // Edge Case #7: Cek kedaluwarsa reservasi sebelum menerima pembayaran DP
  await ensureNotExpiredOrRelease(order, customerId);

  const existingPayments = await listPaymentsByOrder(order.id);
  const dpPayments = existingPayments.filter((p) => p.payment_type === "dp");

  if (dpPayments.some((p) => p.payment_status === "paid")) {
    throw new AppError(409, "Pembayaran DP 50% untuk pesanan ini sudah tercatat lunas.");
  }

  const dpAmount = Number(order.dp_amount);
  const pendingDp = dpPayments.find((p) => p.payment_status === "pending");

  let activePayment: PaymentRow;

  if (pendingDp) {
    if (pendingDp.payment_method === input.payment_method) {
      // Edge Case #8 (Idempotensi): klik berulang metode yang sama mengembalikan tagihan yang sama
      activePayment = pendingDp;
    } else {
      const nextRef = generatePaymentReference(input.payment_method);
      const { data: updated, error: updErr } = await supabaseAdmin
        .from("payments")
        .update({
          payment_method: input.payment_method,
          amount: dpAmount,
          reference_number: nextRef,
        })
        .eq("id", pendingDp.id)
        .eq("payment_status", "pending")
        .select(
          "id, order_id, payment_type, payment_method, amount, payment_status, reference_number, verified_by, paid_at, created_at"
        )
        .single();

      if (updErr || !updated) {
        throw new AppError(500, "Gagal memperbarui metode pembayaran DP.");
      }
      activePayment = updated as PaymentRow;
    }
  } else {
    const referenceNumber = generatePaymentReference(input.payment_method);
    const { data: created, error: createErr } = await supabaseAdmin
      .from("payments")
      .insert({
        order_id: order.id,
        payment_type: "dp",
        payment_method: input.payment_method,
        amount: dpAmount,
        payment_status: "pending",
        reference_number: referenceNumber,
      })
      .select(
        "id, order_id, payment_type, payment_method, amount, payment_status, reference_number, verified_by, paid_at, created_at"
      )
      .single();

    if (createErr || !created) {
      throw new AppError(500, "Gagal membuat catatan tagihan pembayaran DP.");
    }
    activePayment = created as PaymentRow;
  }

  const [allPayments, storeSettings] = await Promise.all([
    listPaymentsByOrder(order.id),
    getStoreSettings(),
  ]);
  const instructions = buildSimulationInstructions({
    method: activePayment.payment_method,
    orderId: order.id,
    orderNumber: order.order_number,
    amount: Number(activePayment.amount),
    referenceNumber: activePayment.reference_number,
    bankName: storeSettings.simulation_bank_name,
    accountNumber: storeSettings.simulation_account_number,
    accountHolder: storeSettings.simulation_account_holder,
    storeName: storeSettings.store_name,
  });

  res.status(pendingDp ? 200 : 201).json({
    success: true,
    message:
      input.payment_method === "cash"
        ? "Pilihan pembayaran tunai DP tercatat. Silakan bayar di kasir toko agar dikonfirmasi Cashier."
        : "Instruksi pembayaran simulasi DP 50% siap. Silakan selesaikan simulasi pembayaran.",
    data: {
      payment: activePayment,
      instructions,
      summary: summarizeOrderPayments({
        totalAmount: Number(order.total_amount),
        dpAmount: Number(order.dp_amount),
        remainingAmount: Number(order.remaining_amount),
        payments: allPayments,
      }),
    },
  });
});

// POST /api/payments/:paymentId/simulate — Customer selesaikan simulasi Bank / VA (PRD §7.3)
export const simulatePaymentResult = asyncHandler(async (req, res) => {
  const paymentId = uuidSchema.parse(req.params.paymentId);
  const { outcome } = simulatePaymentSchema.parse(req.body ?? {});
  const customerId = req.user!.id;

  const { data: payment, error: findErr } = await supabaseAdmin
    .from("payments")
    .select(
      "id, order_id, payment_type, payment_method, amount, payment_status, reference_number, verified_by, paid_at, created_at"
    )
    .eq("id", paymentId)
    .maybeSingle();

  if (findErr) throw new AppError(500, "Gagal memeriksa data pembayaran.");
  if (!payment) throw new AppError(404, "Transaksi pembayaran tidak ditemukan.");

  const order = await fetchOrderContext(payment.order_id);
  if (order.customer_id !== customerId) {
    throw new AppError(403, "Anda tidak memiliki akses ke transaksi pembayaran ini.");
  }

  if (payment.payment_method === "cash") {
    throw new AppError(
      400,
      "Pembayaran tunai di toko hanya dapat dikonfirmasi oleh Cashier atau Owner (PRD §7.4)."
    );
  }

  // Idempotensi jika tombol simulasi berhasil ditekan berulang kali (PRD §15 No. 8)
  if (payment.payment_status === "paid" && outcome === "paid") {
    let resolvedStatus = order.order_status;
    if (payment.payment_type === "dp" && order.order_status === "pending_payment") {
      const nowIso = new Date().toISOString();
      const { data: syncedOrder } = await supabaseAdmin
        .from("orders")
        .update({
          order_status: "pending_confirmation",
          reservation_expires_at: null,
          updated_at: nowIso,
        })
        .eq("id", order.id)
        .eq("order_status", "pending_payment")
        .select("order_status")
        .maybeSingle();

      if (syncedOrder) {
        resolvedStatus = syncedOrder.order_status;
        await recordOrderStatusHistory({
          orderId: order.id,
          oldStatus: "pending_payment",
          newStatus: "pending_confirmation",
          changedBy: customerId,
          notes: `Sinkronisasi pembayaran DP 50% via ${payment.payment_method.toUpperCase()} (${payment.reference_number ?? "-"})`,
        });
      }
    }

    const payments = await listPaymentsByOrder(order.id);
    return res.json({
      success: true,
      message: "Pembayaran simulasi ini sudah tercatat sebelumnya.",
      data: {
        payment,
        order_status: resolvedStatus,
        summary: summarizeOrderPayments({
          totalAmount: Number(order.total_amount),
          dpAmount: Number(order.dp_amount),
          remainingAmount: Number(order.remaining_amount),
          payments,
        }),
      },
    });
  }

  if (payment.payment_status !== "pending") {
    throw new AppError(
      400,
      `Transaksi pembayaran sudah berstatus "${payment.payment_status}" dan tidak dapat disimulasikan ulang.`
    );
  }

  if (payment.payment_type === "dp") {
    if (order.order_status !== "pending_payment") {
      throw new AppError(409, "Status pesanan sudah berubah dan tidak menunggu pembayaran DP.");
    }
    await ensureNotExpiredOrRelease(order, customerId);
  } else {
    const allowedFinalStatuses = ["confirmed", "in_progress", "ready_for_pickup"];
    if (!allowedFinalStatuses.includes(order.order_status)) {
      throw new AppError(
        409,
        "Pelunasan hanya dapat dilakukan untuk pesanan yang sedang aktif/siap diambil."
      );
    }
  }

  const nowIso = new Date().toISOString();

  if (outcome === "failed") {
    const { data: failedPayment, error: failErr } = await supabaseAdmin
      .from("payments")
      .update({ payment_status: "failed" })
      .eq("id", payment.id)
      .eq("payment_status", "pending")
      .select(
        "id, order_id, payment_type, payment_method, amount, payment_status, reference_number, verified_by, paid_at, created_at"
      )
      .maybeSingle();

    if (failErr || !failedPayment) {
      throw new AppError(409, "Status pembayaran berubah sebelum pembaruan selesai.");
    }

    await recordOrderStatusHistory({
      orderId: order.id,
      oldStatus: order.order_status,
      newStatus: order.order_status,
      changedBy: customerId,
      notes: `Simulasi pembayaran ${payment.payment_type.toUpperCase()} (${payment.payment_method.toUpperCase()}) gagal (${payment.reference_number ?? "-"})`,
    });

    const payments = await listPaymentsByOrder(order.id);
    return res.json({
      success: true,
      message: "Simulasi pembayaran gagal dicatat. Anda dapat mencoba metode lain sebelum batas waktu berakhir.",
      data: {
        payment: failedPayment,
        order_status: order.order_status,
        summary: summarizeOrderPayments({
          totalAmount: Number(order.total_amount),
          dpAmount: Number(order.dp_amount),
          remainingAmount: Number(order.remaining_amount),
          payments,
        }),
      },
    });
  }

  // Outcome === "paid" — kunci transisi payment_status secara atomik
  const { data: paidPayment, error: payErr } = await supabaseAdmin
    .from("payments")
    .update({
      payment_status: "paid",
      paid_at: nowIso,
    })
    .eq("id", payment.id)
    .eq("payment_status", "pending")
    .select(
      "id, order_id, payment_type, payment_method, amount, payment_status, reference_number, verified_by, paid_at, created_at"
    )
    .maybeSingle();

  if (payErr || !paidPayment) {
    throw new AppError(409, "Pembayaran sudah diproses sebelumnya.");
  }

  let nextOrderStatus = order.order_status;

  if (payment.payment_type === "dp") {
    const { data: updatedOrder, error: ordErr } = await supabaseAdmin
      .from("orders")
      .update({
        order_status: "pending_confirmation",
        reservation_expires_at: null,
        updated_at: nowIso,
      })
      .eq("id", order.id)
      .eq("order_status", "pending_payment")
      .select("id, order_status")
      .maybeSingle();

    if (ordErr || !updatedOrder) {
      await supabaseAdmin
        .from("payments")
        .update({ payment_status: "pending", paid_at: null })
        .eq("id", payment.id);
      throw new AppError(409, "Status pesanan berubah saat memproses pembayaran DP.");
    }

    nextOrderStatus = updatedOrder.order_status;
    await recordOrderStatusHistory({
      orderId: order.id,
      oldStatus: "pending_payment",
      newStatus: "pending_confirmation",
      changedBy: customerId,
      notes: `Simulasi pembayaran DP 50% berhasil via ${payment.payment_method.toUpperCase()} (${payment.reference_number ?? "-"})`,
    });
  } else {
    await recordOrderStatusHistory({
      orderId: order.id,
      oldStatus: order.order_status,
      newStatus: order.order_status,
      changedBy: customerId,
      notes: `Simulasi pelunasan sisa 50% berhasil via ${payment.payment_method.toUpperCase()} (${payment.reference_number ?? "-"})`,
    });
  }

  const payments = await listPaymentsByOrder(order.id);
  res.json({
    success: true,
    message:
      payment.payment_type === "dp"
        ? "Simulasi pembayaran DP 50% berhasil. Pesanan kini menunggu konfirmasi toko."
        : "Simulasi pelunasan sisa pembayaran berhasil dicatat.",
    data: {
      payment: paidPayment,
      order_status: nextOrderStatus,
      summary: summarizeOrderPayments({
        totalAmount: Number(order.total_amount),
        dpAmount: Number(order.dp_amount),
        remainingAmount: Number(order.remaining_amount),
        payments,
      }),
    },
  });
});

// POST /api/payments/final — Pelunasan sisa 50% (Customer via Bank/VA/Cash, atau Staff terima tunai di toko)
export const initiateOrCollectFinalPayment = asyncHandler(async (req, res) => {
  const input = initiatePaymentSchema.parse(req.body);
  const actorId = req.user!.id;
  const isStaff = req.user!.role === "cashier" || req.user!.role === "owner";

  const order = await fetchOrderContext(input.order_id);
  if (!isStaff && order.customer_id !== actorId) {
    throw new AppError(403, "Anda tidak memiliki akses ke pesanan ini.");
  }

  const allowedStatuses = ["confirmed", "in_progress", "ready_for_pickup"];
  if (!allowedStatuses.includes(order.order_status)) {
    throw new AppError(
      400,
      "Pelunasan hanya dapat diproses setelah pesanan dikonfirmasi dan belum selesai/dibatalkan."
    );
  }

  if (Number(order.remaining_amount) <= 0) {
    throw new AppError(400, "Pesanan ini tidak memiliki sisa tagihan pelunasan.");
  }

  const existingPayments = await listPaymentsByOrder(order.id);
  const dpPaid = existingPayments.some(
    (p) => p.payment_type === "dp" && p.payment_status === "paid"
  );
  if (!dpPaid) {
    throw new AppError(400, "Pembayaran DP 50% harus berstatus lunas sebelum pelunasan.");
  }

  const finalPayments = existingPayments.filter((p) => p.payment_type === "final");
  if (finalPayments.some((p) => p.payment_status === "paid")) {
    throw new AppError(409, "Pelunasan pesanan ini sudah tercatat lunas.");
  }

  const finalAmount = Number(order.remaining_amount);
  const pendingFinal = finalPayments.find((p) => p.payment_status === "pending");

  // Jika Cashier/Owner langsung menerima pelunasan tunai di toko saat pengambilan
  if (isStaff && input.payment_method === "cash") {
    const nowIso = new Date().toISOString();
    let collected: PaymentRow;

    if (pendingFinal) {
      const { data: updated, error: updErr } = await supabaseAdmin
        .from("payments")
        .update({
          payment_method: "cash",
          amount: finalAmount,
          payment_status: "paid",
          verified_by: actorId,
          paid_at: nowIso,
          reference_number:
            pendingFinal.reference_number ?? generatePaymentReference("cash"),
        })
        .eq("id", pendingFinal.id)
        .eq("payment_status", "pending")
        .select(
          "id, order_id, payment_type, payment_method, amount, payment_status, reference_number, verified_by, paid_at, created_at"
        )
        .single();

      if (updErr || !updated) {
        throw new AppError(500, "Gagal mengonfirmasi pelunasan tunai.");
      }
      collected = updated as PaymentRow;
    } else {
      const { data: created, error: createErr } = await supabaseAdmin
        .from("payments")
        .insert({
          order_id: order.id,
          payment_type: "final",
          payment_method: "cash",
          amount: finalAmount,
          payment_status: "paid",
          reference_number: generatePaymentReference("cash"),
          verified_by: actorId,
          paid_at: nowIso,
        })
        .select(
          "id, order_id, payment_type, payment_method, amount, payment_status, reference_number, verified_by, paid_at, created_at"
        )
        .single();

      if (createErr || !created) {
        throw new AppError(500, "Gagal mencatat pelunasan tunai.");
      }
      collected = created as PaymentRow;
    }

    await recordOrderStatusHistory({
      orderId: order.id,
      oldStatus: order.order_status,
      newStatus: order.order_status,
      changedBy: actorId,
      notes: `Pelunasan tunai sebesar Rp${finalAmount.toLocaleString("id-ID")} diterima di toko (${collected.reference_number ?? "-"})`,
    });

    await recordAuditLog({
      actorId,
      action: "payment.final_cash_collected",
      entityType: "payment",
      entityId: collected.id,
      metadata: {
        order_id: order.id,
        order_number: order.order_number,
        amount: finalAmount,
      },
    });

    const allPayments = await listPaymentsByOrder(order.id);
    return res.status(200).json({
      success: true,
      message: "Pelunasan tunai berhasil dicatat dan diverifikasi.",
      data: {
        payment: collected,
        instructions: null,
        summary: summarizeOrderPayments({
          totalAmount: Number(order.total_amount),
          dpAmount: Number(order.dp_amount),
          remainingAmount: Number(order.remaining_amount),
          payments: allPayments,
        }),
      },
    });
  }

  // Customer (atau Staff) menyiapkan instruksi pelunasan (Bank/VA simulasi atau Cash pending)
  let activePayment: PaymentRow;

  if (pendingFinal) {
    if (pendingFinal.payment_method === input.payment_method) {
      activePayment = pendingFinal;
    } else {
      const { data: updated, error: updErr } = await supabaseAdmin
        .from("payments")
        .update({
          payment_method: input.payment_method,
          amount: finalAmount,
          reference_number: generatePaymentReference(input.payment_method),
        })
        .eq("id", pendingFinal.id)
        .eq("payment_status", "pending")
        .select(
          "id, order_id, payment_type, payment_method, amount, payment_status, reference_number, verified_by, paid_at, created_at"
        )
        .single();

      if (updErr || !updated) {
        throw new AppError(500, "Gagal memperbarui metode pelunasan.");
      }
      activePayment = updated as PaymentRow;
    }
  } else {
    const { data: created, error: createErr } = await supabaseAdmin
      .from("payments")
      .insert({
        order_id: order.id,
        payment_type: "final",
        payment_method: input.payment_method,
        amount: finalAmount,
        payment_status: "pending",
        reference_number: generatePaymentReference(input.payment_method),
      })
      .select(
        "id, order_id, payment_type, payment_method, amount, payment_status, reference_number, verified_by, paid_at, created_at"
      )
      .single();

    if (createErr || !created) {
      throw new AppError(500, "Gagal membuat tagihan pelunasan.");
    }
    activePayment = created as PaymentRow;
  }

  const [allPayments, storeSettings] = await Promise.all([
    listPaymentsByOrder(order.id),
    getStoreSettings(),
  ]);
  const instructions = buildSimulationInstructions({
    method: activePayment.payment_method as PaymentMethod,
    orderId: order.id,
    orderNumber: order.order_number,
    amount: Number(activePayment.amount),
    referenceNumber: activePayment.reference_number,
    bankName: storeSettings.simulation_bank_name,
    accountNumber: storeSettings.simulation_account_number,
    accountHolder: storeSettings.simulation_account_holder,
    storeName: storeSettings.store_name,
  });

  res.status(pendingFinal ? 200 : 201).json({
    success: true,
    message:
      input.payment_method === "cash"
        ? "Tagihan pelunasan tunai tercatat. Silakan bayar di kasir saat pengambilan kue."
        : "Instruksi pelunasan simulasi siap diselesaikan.",
    data: {
      payment: activePayment,
      instructions,
      summary: summarizeOrderPayments({
        totalAmount: Number(order.total_amount),
        dpAmount: Number(order.dp_amount),
        remainingAmount: Number(order.remaining_amount),
        payments: allPayments,
      }),
    },
  });
});

// POST /api/payments/:paymentId/confirm-cash — Cashier/Owner konfirmasi penerimaan tunai (PRD §7.4)
export const confirmCashPayment = asyncHandler(async (req, res) => {
  const paymentId = uuidSchema.parse(req.params.paymentId);
  const staffId = req.user!.id;

  const { data: payment, error: findErr } = await supabaseAdmin
    .from("payments")
    .select(
      "id, order_id, payment_type, payment_method, amount, payment_status, reference_number, verified_by, paid_at, created_at"
    )
    .eq("id", paymentId)
    .maybeSingle();

  if (findErr) throw new AppError(500, "Gagal memeriksa data pembayaran.");
  if (!payment) throw new AppError(404, "Transaksi pembayaran tidak ditemukan.");

  if (payment.payment_method !== "cash") {
    throw new AppError(400, "Konfirmasi tunai hanya berlaku untuk metode pembayaran cash.");
  }
  if (payment.payment_status !== "pending") {
    throw new AppError(
      400,
      `Pembayaran ini sudah berstatus "${payment.payment_status}".`
    );
  }

  const order = await fetchOrderContext(payment.order_id);

  if (payment.payment_type === "dp") {
    if (order.order_status !== "pending_payment") {
      throw new AppError(409, "Status pesanan tidak lagi menunggu pembayaran DP.");
    }
    await ensureNotExpiredOrRelease(order, staffId);
  } else {
    const allowedFinal = ["confirmed", "in_progress", "ready_for_pickup"];
    if (!allowedFinal.includes(order.order_status)) {
      throw new AppError(409, "Status pesanan tidak valid untuk konfirmasi pelunasan.");
    }
  }

  const nowIso = new Date().toISOString();

  const { data: confirmedPayment, error: updPayErr } = await supabaseAdmin
    .from("payments")
    .update({
      payment_status: "paid",
      verified_by: staffId,
      paid_at: nowIso,
    })
    .eq("id", payment.id)
    .eq("payment_status", "pending")
    .select(
      "id, order_id, payment_type, payment_method, amount, payment_status, reference_number, verified_by, paid_at, created_at"
    )
    .maybeSingle();

  if (updPayErr || !confirmedPayment) {
    throw new AppError(409, "Pembayaran sudah diproses oleh petugas lain.");
  }

  let nextOrderStatus = order.order_status;

  if (payment.payment_type === "dp") {
    const { data: updatedOrder, error: updOrdErr } = await supabaseAdmin
      .from("orders")
      .update({
        order_status: "pending_confirmation",
        reservation_expires_at: null,
        updated_at: nowIso,
      })
      .eq("id", order.id)
      .eq("order_status", "pending_payment")
      .select("id, order_status")
      .maybeSingle();

    if (updOrdErr || !updatedOrder) {
      await supabaseAdmin
        .from("payments")
        .update({ payment_status: "pending", verified_by: null, paid_at: null })
        .eq("id", payment.id);
      throw new AppError(409, "Status pesanan berubah saat konfirmasi tunai DP.");
    }

    nextOrderStatus = updatedOrder.order_status;
    await recordOrderStatusHistory({
      orderId: order.id,
      oldStatus: "pending_payment",
      newStatus: "pending_confirmation",
      changedBy: staffId,
      notes: `Cashier mengonfirmasi penerimaan DP tunai (${payment.reference_number ?? "-"})`,
    });
  } else {
    await recordOrderStatusHistory({
      orderId: order.id,
      oldStatus: order.order_status,
      newStatus: order.order_status,
      changedBy: staffId,
      notes: `Cashier mengonfirmasi pelunasan tunai (${payment.reference_number ?? "-"})`,
    });
  }

  await recordAuditLog({
    actorId: staffId,
    action: "payment.cash_confirmed",
    entityType: "payment",
    entityId: confirmedPayment.id,
    metadata: {
      order_id: order.id,
      order_number: order.order_number,
      payment_type: payment.payment_type,
      amount: Number(payment.amount),
    },
  });

  const payments = await listPaymentsByOrder(order.id);
  res.json({
    success: true,
    message: "Penerimaan pembayaran tunai berhasil dikonfirmasi.",
    data: {
      payment: confirmedPayment,
      order_status: nextOrderStatus,
      summary: summarizeOrderPayments({
        totalAmount: Number(order.total_amount),
        dpAmount: Number(order.dp_amount),
        remainingAmount: Number(order.remaining_amount),
        payments,
      }),
    },
  });
});

// POST /api/payments/:paymentId/correct — Koreksi kesalahan konfirmasi pembayaran oleh Owner (PRD §15 No. 16)
export const correctPaymentStatus = asyncHandler(async (req, res) => {
  const paymentId = uuidSchema.parse(req.params.paymentId);
  const { new_status, reason } = correctPaymentSchema.parse(req.body);
  const ownerId = req.user!.id;

  const { data: payment, error: findErr } = await supabaseAdmin
    .from("payments")
    .select(
      "id, order_id, payment_type, payment_method, amount, payment_status, reference_number, verified_by, paid_at, created_at"
    )
    .eq("id", paymentId)
    .maybeSingle();

  if (findErr) throw new AppError(500, "Gagal memeriksa transaksi pembayaran.");
  if (!payment) throw new AppError(404, "Transaksi pembayaran tidak ditemukan.");

  if (payment.payment_status !== "paid") {
    throw new AppError(
      400,
      "Koreksi status hanya diperlukan untuk pembayaran yang tercatat lunas (paid)."
    );
  }

  const order = await fetchOrderContext(payment.order_id);
  const oldPaymentStatus = payment.payment_status;

  const { data: correctedPayment, error: updErr } = await supabaseAdmin
    .from("payments")
    .update({
      payment_status: new_status,
      verified_by: ownerId,
    })
    .eq("id", payment.id)
    .eq("payment_status", "paid")
    .select(
      "id, order_id, payment_type, payment_method, amount, payment_status, reference_number, verified_by, paid_at, created_at"
    )
    .maybeSingle();

  if (updErr || !correctedPayment) {
    throw new AppError(409, "Gagal mengoreksi status pembayaran.");
  }

  // Jika yang dikoreksi adalah DP sementara order masih di pending_confirmation, kembalikan ke pending_payment
  if (payment.payment_type === "dp" && order.order_status === "pending_confirmation") {
    await supabaseAdmin
      .from("orders")
      .update({
        order_status: "pending_payment",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id)
      .eq("order_status", "pending_confirmation");

    await recordOrderStatusHistory({
      orderId: order.id,
      oldStatus: "pending_confirmation",
      newStatus: "pending_payment",
      changedBy: ownerId,
      notes: `Koreksi pembayaran DP oleh Owner (${new_status}): ${reason}`,
    });
  } else {
    await recordOrderStatusHistory({
      orderId: order.id,
      oldStatus: order.order_status,
      newStatus: order.order_status,
      changedBy: ownerId,
      notes: `Koreksi pembayaran ${payment.payment_type.toUpperCase()} menjadi ${new_status} oleh Owner: ${reason}`,
    });
  }

  await recordAuditLog({
    actorId: ownerId,
    action: "payment.corrected_by_owner",
    entityType: "payment",
    entityId: payment.id,
    metadata: {
      order_id: order.id,
      order_number: order.order_number,
      old_status: oldPaymentStatus,
      new_status,
      reason,
    },
  });

  const payments = await listPaymentsByOrder(order.id);
  res.json({
    success: true,
    message: `Status pembayaran berhasil dikoreksi menjadi ${new_status} dan dicatat di audit log.`,
    data: {
      payment: correctedPayment,
      summary: summarizeOrderPayments({
        totalAmount: Number(order.total_amount),
        dpAmount: Number(order.dp_amount),
        remainingAmount: Number(order.remaining_amount),
        payments,
      }),
    },
  });
});
