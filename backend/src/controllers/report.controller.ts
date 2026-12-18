import { z } from "zod";
import { supabaseAdmin } from "../config/supabase";
import { attachCustomerProfiles } from "../services/order.service";
import { AppError } from "../utils/app-error";
import { asyncHandler } from "../utils/async-handler";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const salesReportQuerySchema = z.object({
  from: z.string().regex(DATE_RE, "Format tanggal awal harus YYYY-MM-DD").optional(),
  to: z.string().regex(DATE_RE, "Format tanggal akhir harus YYYY-MM-DD").optional(),
  order_type: z.enum(["ready_stock", "preorder", "custom"]).optional(),
});

interface ReportOrderRow {
  id: string;
  order_number: string;
  customer_id: string;
  pickup_date: string;
  order_status: string;
  total_amount: number;
  dp_amount: number;
  remaining_amount: number;
  created_at: string;
  order_items: Array<{
    order_type: "ready_stock" | "preorder" | "custom";
    product_name_snapshot: string;
    quantity: number;
    subtotal: number;
  }> | null;
  payments: Array<{
    id: string;
    payment_type: "dp" | "final";
    payment_method: "bank" | "va" | "cash";
    amount: number;
    payment_status: "pending" | "paid" | "failed" | "refunded";
    paid_at: string | null;
    created_at: string;
  }> | null;
}

// GET /api/reports/sales — Laporan Penjualan & Transaksi (Khusus Owner, PRD §4.3 & FR-15)
export const getSalesReport = asyncHandler(async (req, res) => {
  const queryParams = salesReportQuerySchema.parse(req.query);

  if (queryParams.from && queryParams.to && queryParams.from > queryParams.to) {
    throw new AppError(400, "Tanggal mulai tidak boleh lebih besar dari tanggal akhir.");
  }

  let dbQuery = supabaseAdmin
    .from("orders")
    .select(
      `
      id,
      order_number,
      customer_id,
      pickup_date,
      order_status,
      total_amount,
      dp_amount,
      remaining_amount,
      created_at,
      order_items (
        order_type,
        product_name_snapshot,
        quantity,
        subtotal
      ),
      payments (
        id,
        payment_type,
        payment_method,
        amount,
        payment_status,
        paid_at,
        created_at
      )
    `
    )
    .order("created_at", { ascending: false });

  if (queryParams.from) {
    dbQuery = dbQuery.gte("created_at", `${queryParams.from}T00:00:00.000Z`);
  }
  if (queryParams.to) {
    dbQuery = dbQuery.lte("created_at", `${queryParams.to}T23:59:59.999Z`);
  }

  const { data: rawOrders, error } = await dbQuery;
  if (error) {
    throw new AppError(500, "Gagal memuat data laporan penjualan.");
  }

  const orders = ((rawOrders ?? []) as ReportOrderRow[]).filter((order) => {
    if (!queryParams.order_type) return true;
    return (order.order_items ?? []).some(
      (item) => item.order_type === queryParams.order_type
    );
  });

  const enrichedOrders = await attachCustomerProfiles(orders);

  let nonCancelledOrdersCount = 0;
  let completedOrdersCount = 0;
  let cancelledOrdersCount = 0;
  let grossOrderValue = 0;
  let totalCashReceived = 0;
  let dpReceived = 0;
  let finalReceived = 0;
  let outstandingReceivable = 0;

  const byMethod = {
    bank: { count: 0, amount: 0 },
    va: { count: 0, amount: 0 },
    cash: { count: 0, amount: 0 },
  };

  const byOrderType = {
    ready_stock: { orders_count: 0, quantity: 0, revenue: 0 },
    preorder: { orders_count: 0, quantity: 0, revenue: 0 },
    custom: { orders_count: 0, quantity: 0, revenue: 0 },
  };

  const dailyMap = new Map<
    string,
    { date: string; orders_count: number; gross_amount: number; paid_amount: number }
  >();

  const topProductsMap = new Map<
    string,
    { product_name: string; quantity: number; revenue: number; orders_count: number }
  >();

  const transactionRows = [];

  for (const order of enrichedOrders) {
    const isCancelled = order.order_status === "cancelled";
    const isCompleted = order.order_status === "completed";
    const orderDate = order.created_at.slice(0, 10);

    const paidList = (order.payments ?? []).filter(
      (p) => p.payment_status === "paid"
    );
    const orderPaidTotal = paidList.reduce((sum, p) => sum + Number(p.amount), 0);

    for (const p of paidList) {
      const amt = Number(p.amount);
      totalCashReceived += amt;
      if (p.payment_type === "dp") dpReceived += amt;
      else if (p.payment_type === "final") finalReceived += amt;

      if (p.payment_method in byMethod) {
        byMethod[p.payment_method].count += 1;
        byMethod[p.payment_method].amount += amt;
      }
    }

    if (isCancelled) {
      cancelledOrdersCount += 1;
    } else {
      nonCancelledOrdersCount += 1;
      if (isCompleted) completedOrdersCount += 1;

      const orderTotal = Number(order.total_amount);
      grossOrderValue += orderTotal;
      outstandingReceivable += Math.max(0, orderTotal - orderPaidTotal);

      const daily = dailyMap.get(orderDate) ?? {
        date: orderDate,
        orders_count: 0,
        gross_amount: 0,
        paid_amount: 0,
      };
      daily.orders_count += 1;
      daily.gross_amount += orderTotal;
      daily.paid_amount += orderPaidTotal;
      dailyMap.set(orderDate, daily);

      const seenTypesInOrder = new Set<string>();
      const seenProductsInOrder = new Set<string>();

      for (const item of order.order_items ?? []) {
        if (queryParams.order_type && item.order_type !== queryParams.order_type) {
          continue;
        }
        const qty = Number(item.quantity);
        const sub = Number(item.subtotal);

        if (item.order_type in byOrderType) {
          byOrderType[item.order_type].quantity += qty;
          byOrderType[item.order_type].revenue += sub;
          if (!seenTypesInOrder.has(item.order_type)) {
            byOrderType[item.order_type].orders_count += 1;
            seenTypesInOrder.add(item.order_type);
          }
        }

        const prodKey = item.product_name_snapshot;
        const prodEntry = topProductsMap.get(prodKey) ?? {
          product_name: prodKey,
          quantity: 0,
          revenue: 0,
          orders_count: 0,
        };
        prodEntry.quantity += qty;
        prodEntry.revenue += sub;
        if (!seenProductsInOrder.has(prodKey)) {
          prodEntry.orders_count += 1;
          seenProductsInOrder.add(prodKey);
        }
        topProductsMap.set(prodKey, prodEntry);
      }
    }

    const items = order.order_items ?? [];
    transactionRows.push({
      id: order.id,
      order_number: order.order_number,
      created_at: order.created_at,
      pickup_date: order.pickup_date,
      customer_name: order.customer?.full_name ?? "Customer",
      order_status: order.order_status,
      order_types: [...new Set(items.map((i) => i.order_type))],
      items_summary:
        items.map((i) => `${i.product_name_snapshot} ×${i.quantity}`).join(", ") || "-",
      total_amount: Number(order.total_amount),
      paid_amount: orderPaidTotal,
      remaining_amount: Math.max(0, Number(order.total_amount) - orderPaidTotal),
    });
  }

  const dailyBreakdown = Array.from(dailyMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  const topProducts = Array.from(topProductsMap.values())
    .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
    .slice(0, 10);

  const averageOrderValue =
    nonCancelledOrdersCount > 0
      ? Math.round(grossOrderValue / nonCancelledOrdersCount)
      : 0;

  res.json({
    success: true,
    data: {
      filters: {
        from: queryParams.from ?? null,
        to: queryParams.to ?? null,
        order_type: queryParams.order_type ?? null,
      },
      summary: {
        total_orders: enrichedOrders.length,
        active_orders: nonCancelledOrdersCount,
        completed_orders: completedOrdersCount,
        cancelled_orders: cancelledOrdersCount,
        gross_order_value: grossOrderValue,
        total_cash_received: totalCashReceived,
        dp_received: dpReceived,
        final_received: finalReceived,
        outstanding_receivable: outstandingReceivable,
        average_order_value: averageOrderValue,
      },
      by_payment_method: byMethod,
      by_order_type: byOrderType,
      daily_breakdown: dailyBreakdown,
      top_products: topProducts,
      transactions: transactionRows,
    },
  });
});
