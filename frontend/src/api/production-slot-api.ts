// =============================================================
// API: KAPASITAS PRODUKSI (Owner)
// Endpoint: /api/production-slots
// =============================================================

import apiClient from "./api-client";
import type {
    ListSlotsParams,
    ProductionSlot,
    ProductionSlotInput,
    ProductionSlotUpdate,
} from "../types/production-slot";

interface ApiEnvelope<T> {
    success: boolean;
    message?: string;
    data: T;
}

// GET /api/production-slots — slot produksi yang tersedia untuk Customer (publik)
export async function getAvailableSlotsApi(
    params?: ListSlotsParams
): Promise<{ data: ApiEnvelope<ProductionSlot[]> }> {
    const res = await apiClient.get<ApiEnvelope<ProductionSlot[]>>(
        "/production-slots",
        { params }
    );
    return res;
}

// GET /api/production-slots/manage — semua slot (aktif & nonaktif)
export async function getManageSlotsApi(
    params?: ListSlotsParams
): Promise<{ data: ApiEnvelope<ProductionSlot[]> }> {
    const res = await apiClient.get<ApiEnvelope<ProductionSlot[]>>(
        "/production-slots/manage",
        { params }
    );
    return res;
}

// POST /api/production-slots — tambah slot baru
export async function createSlotApi(
    input: ProductionSlotInput
): Promise<{ data: ApiEnvelope<ProductionSlot> }> {
    const res = await apiClient.post<ApiEnvelope<ProductionSlot>>(
        "/production-slots",
        input
    );
    return res;
}

// PATCH /api/production-slots/:id — edit / toggle
export async function updateSlotApi(
    id: string,
    input: ProductionSlotUpdate
): Promise<{ data: ApiEnvelope<ProductionSlot> }> {
    const res = await apiClient.patch<ApiEnvelope<ProductionSlot>>(
        `/production-slots/${id}`,
        input
    );
    return res;
}