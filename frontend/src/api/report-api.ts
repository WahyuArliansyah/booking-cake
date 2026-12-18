// =============================================================
// API LAPORAN PENJUALAN — Komunikasi dengan /api/reports (Owner)
// =============================================================

import apiClient from "./api-client";
import type { ApiResponse } from "../types/auth";
import type { SalesReportFilters, SalesReportResult } from "../types/report";

/** GET /reports/sales — Ringkasan & rincian laporan penjualan toko. */
export const getSalesReportApi = (filters: SalesReportFilters = {}) => {
  const params: Record<string, string> = {};
  if (filters.from) params.from = filters.from;
  if (filters.to) params.to = filters.to;
  if (filters.order_type) params.order_type = filters.order_type;

  return apiClient.get<ApiResponse<SalesReportResult>>("/reports/sales", {
    params,
  });
};
