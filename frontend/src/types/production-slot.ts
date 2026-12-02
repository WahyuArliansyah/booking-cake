// =============================================================
// TIPE: KAPASITAS PRODUKSI — match backend productionSlot.controller
// =============================================================

export interface ProductionSlot {
    id: string;
    slot_date: string;          // YYYY-MM-DD
    start_time: string;         // HH:mm:ss (backend normalize)
    end_time: string;           // HH:mm:ss
    capacity: number;
    reserved_capacity: number;
    remaining_capacity: number; // computed by backend
    is_available: boolean;
    created_at: string;
}

export interface ProductionSlotInput {
    slot_date: string;          // YYYY-MM-DD
    start_time: string;         // HH:mm (backend accept, akan jadi HH:mm:ss)
    end_time: string;
    capacity: number;
    is_available?: boolean;
}

export interface ProductionSlotUpdate {
    slot_date?: string;
    start_time?: string;
    end_time?: string;
    capacity?: number;
    is_available?: boolean;
}

export interface ListSlotsParams {
    date?: string;
    from?: string;
    to?: string;
}