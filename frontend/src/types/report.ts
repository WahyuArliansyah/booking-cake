// =============================================================
// TIPE DATA LAPORAN PENJUALAN (KHUSUS OWNER)
// Sesuai respons GET /api/reports/sales
// =============================================================

import type { OrderStatus, OrderType } from "./order";

export interface SalesReportFilters {
  from?: string;
  to?: string;
  order_type?: OrderType;
}

export interface SalesReportSummary {
  total_orders: number;
  active_orders: number;
  completed_orders: number;
  cancelled_orders: number;
  gross_order_value: number;
  total_cash_received: number;
  dp_received: number;
  final_received: number;
  outstanding_receivable: number;
  average_order_value: number;
}

export interface PaymentMethodStat {
  count: number;
  amount: number;
}

export interface OrderTypeStat {
  orders_count: number;
  quantity: number;
  revenue: number;
}

export interface DailySalesPoint {
  date: string;
  orders_count: number;
  gross_amount: number;
  paid_amount: number;
}

export interface TopSellingProduct {
  product_name: string;
  quantity: number;
  revenue: number;
  orders_count: number;
}

export interface ReportTransactionRow {
  id: string;
  order_number: string;
  created_at: string;
  pickup_date: string;
  customer_name: string;
  order_status: OrderStatus;
  order_types: OrderType[];
  items_summary: string;
  total_amount: number;
  paid_amount: number;
  remaining_amount: number;
}

export interface SalesReportResult {
  filters: {
    from: string | null;
    to: string | null;
    order_type: OrderType | null;
  };
  summary: SalesReportSummary;
  by_payment_method: {
    bank: PaymentMethodStat;
    va: PaymentMethodStat;
    cash: PaymentMethodStat;
  };
  by_order_type: {
    ready_stock: OrderTypeStat;
    preorder: OrderTypeStat;
    custom: OrderTypeStat;
  };
  daily_breakdown: DailySalesPoint[];
  top_products: TopSellingProduct[];
  transactions: ReportTransactionRow[];
}
