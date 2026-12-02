import { z } from "zod";
import { supabaseAdmin } from "../config/supabase";
import { AppError } from "../utils/app-error";
import { asyncHandler } from "../utils/async-handler";
import { recordAuditLog } from "../utils/audit-log";

/* ---------- Schema & Helper Validasi ---------- */

const uuidSchema = z.string().uuid("Format ID slot tidak valid");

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

const slotDateSchema = z
  .string()
  .trim()
  .refine(isValidCalendarDate, "Format tanggal tidak valid (gunakan YYYY-MM-DD)");

const slotTimeSchema = z
  .string()
  .trim()
  .regex(TIME_RE, "Format jam tidak valid (contoh: 09:00)")
  .transform(normalizeTime);

const capacitySchema = z
  .number({ message: "Kapasitas harus berupa angka" })
  .int("Kapasitas harus berupa bilangan bulat")
  .min(0, "Kapasitas tidak boleh negatif");

const createSlotSchema = z
  .object({
    slot_date: slotDateSchema,
    start_time: slotTimeSchema,
    end_time: slotTimeSchema,
    capacity: capacitySchema,
    is_available: z.boolean().optional().default(true),
  })
  .refine((v) => v.end_time > v.start_time, {
    path: ["end_time"],
    message: "Jam selesai harus lebih besar dari jam mulai",
  });

const updateSlotSchema = z
  .object({
    slot_date: slotDateSchema.optional(),
    start_time: slotTimeSchema.optional(),
    end_time: slotTimeSchema.optional(),
    capacity: capacitySchema.optional(),
    is_available: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Tidak ada data slot yang diubah",
  });

const SLOT_SELECT =
  "id, slot_date, start_time, end_time, capacity, reserved_capacity, is_available, created_at";

interface SlotRow {
  id: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  capacity: number;
  reserved_capacity: number;
  is_available: boolean;
  created_at: string;
}

const withRemainingCapacity = (slot: SlotRow) => ({
  ...slot,
  remaining_capacity: Math.max(0, slot.capacity - slot.reserved_capacity),
});

async function ensureNoOverlappingSlot(
  slotDate: string,
  startTime: string,
  endTime: string,
  excludeId?: string
) {
  let query = supabaseAdmin
    .from("production_slots")
    .select("id, start_time, end_time")
    .eq("slot_date", slotDate)
    .lt("start_time", endTime)
    .gt("end_time", startTime);

  if (excludeId) {
    query = query.neq("id", excludeId);
  }

  const { data, error } = await query;
  if (error) throw new AppError(500, "Gagal memeriksa bentrok jadwal slot.");

  if (data && data.length > 0) {
    throw new AppError(
      409,
      "Rentang waktu bertumpukan dengan slot produksi lain pada tanggal yang sama."
    );
  }
}

/* ---------- Handler Publik (Untuk Pemilihan Jadwal Customer) ---------- */

// GET /api/production-slots — Daftar slot aktif beserta sisa kapasitasnya
export const listAvailableSlots = asyncHandler(async (req, res) => {
  const date =
    typeof req.query.date === "string" && req.query.date.trim()
      ? slotDateSchema.parse(req.query.date.trim())
      : null;
  const from =
    typeof req.query.from === "string" && req.query.from.trim()
      ? slotDateSchema.parse(req.query.from.trim())
      : null;
  const to =
    typeof req.query.to === "string" && req.query.to.trim()
      ? slotDateSchema.parse(req.query.to.trim())
      : null;

  let query = supabaseAdmin
    .from("production_slots")
    .select(SLOT_SELECT)
    .eq("is_available", true)
    .order("slot_date", { ascending: true })
    .order("start_time", { ascending: true });

  if (date) {
    query = query.eq("slot_date", date);
  } else {
    if (from) query = query.gte("slot_date", from);
    if (to) query = query.lte("slot_date", to);
  }

  const { data, error } = await query;
  if (error) throw new AppError(500, "Gagal memuat jadwal slot produksi.");

  res.json({
    success: true,
    data: (data ?? []).map((slot) => withRemainingCapacity(slot as SlotRow)),
  });
});

/* ---------- Handler Khusus Owner (Manajemen Kapasitas Produksi) ---------- */

// GET /api/production-slots/manage — Semua slot produksi (aktif & nonaktif)
export const listManageSlots = asyncHandler(async (req, res) => {
  const date =
    typeof req.query.date === "string" && req.query.date.trim()
      ? slotDateSchema.parse(req.query.date.trim())
      : null;
  const from =
    typeof req.query.from === "string" && req.query.from.trim()
      ? slotDateSchema.parse(req.query.from.trim())
      : null;
  const to =
    typeof req.query.to === "string" && req.query.to.trim()
      ? slotDateSchema.parse(req.query.to.trim())
      : null;

  let query = supabaseAdmin
    .from("production_slots")
    .select(SLOT_SELECT)
    .order("slot_date", { ascending: true })
    .order("start_time", { ascending: true });

  if (date) {
    query = query.eq("slot_date", date);
  } else {
    if (from) query = query.gte("slot_date", from);
    if (to) query = query.lte("slot_date", to);
  }

  const { data, error } = await query;
  if (error) throw new AppError(500, "Gagal memuat data kapasitas produksi.");

  res.json({
    success: true,
    data: (data ?? []).map((slot) => withRemainingCapacity(slot as SlotRow)),
  });
});

// POST /api/production-slots — Tambah slot kapasitas produksi baru
export const createSlot = asyncHandler(async (req, res) => {
  const input = createSlotSchema.parse(req.body);

  await ensureNoOverlappingSlot(input.slot_date, input.start_time, input.end_time);

  const { data, error } = await supabaseAdmin
    .from("production_slots")
    .insert({
      slot_date: input.slot_date,
      start_time: input.start_time,
      end_time: input.end_time,
      capacity: input.capacity,
      reserved_capacity: 0,
      is_available: input.is_available,
    })
    .select(SLOT_SELECT)
    .single();

  if (error || !data) {
    throw new AppError(500, "Gagal menambahkan slot produksi.");
  }

  await recordAuditLog({
    actorId: req.user!.id,
    action: "production_slot.created",
    entityType: "production_slot",
    entityId: data.id,
    metadata: {
      slot_date: data.slot_date,
      start_time: data.start_time,
      end_time: data.end_time,
      capacity: data.capacity,
      is_available: data.is_available,
    },
  });

  res.status(201).json({
    success: true,
    message: "Slot kapasitas produksi berhasil ditambahkan.",
    data: withRemainingCapacity(data as SlotRow),
  });
});

// PATCH /api/production-slots/:id — Edit slot atau ubah kapasitas / ketersediaan
export const updateSlot = asyncHandler(async (req, res) => {
  const id = uuidSchema.parse(req.params.id);
  const updates = updateSlotSchema.parse(req.body);

  const { data: current, error: findError } = await supabaseAdmin
    .from("production_slots")
    .select(SLOT_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (findError) throw new AppError(500, "Gagal memeriksa data slot produksi.");
  if (!current) throw new AppError(404, "Slot produksi tidak ditemukan.");

  const nextDate = updates.slot_date ?? current.slot_date;
  const nextStart = updates.start_time ?? current.start_time;
  const nextEnd = updates.end_time ?? current.end_time;

  if (nextEnd <= nextStart) {
    throw new AppError(400, "Jam selesai harus lebih besar dari jam mulai.");
  }

  if (
    updates.capacity !== undefined &&
    updates.capacity < current.reserved_capacity
  ) {
    throw new AppError(
      400,
      `Kapasitas maksimum tidak boleh kurang dari kapasitas yang sudah dipesan (${current.reserved_capacity}).`
    );
  }

  await ensureNoOverlappingSlot(nextDate, nextStart, nextEnd, id);

  const payload: Record<string, unknown> = {};
  if (updates.slot_date !== undefined) payload.slot_date = updates.slot_date;
  if (updates.start_time !== undefined) payload.start_time = updates.start_time;
  if (updates.end_time !== undefined) payload.end_time = updates.end_time;
  if (updates.capacity !== undefined) payload.capacity = updates.capacity;
  if (updates.is_available !== undefined) payload.is_available = updates.is_available;

  const { data, error } = await supabaseAdmin
    .from("production_slots")
    .update(payload)
    .eq("id", id)
    .select(SLOT_SELECT)
    .single();

  if (error || !data) {
    throw new AppError(500, "Gagal memperbarui slot produksi.");
  }

  await recordAuditLog({
    actorId: req.user!.id,
    action: "production_slot.updated",
    entityType: "production_slot",
    entityId: data.id,
    metadata: {
      before: {
        slot_date: current.slot_date,
        start_time: current.start_time,
        end_time: current.end_time,
        capacity: current.capacity,
        is_available: current.is_available,
      },
      after: {
        slot_date: data.slot_date,
        start_time: data.start_time,
        end_time: data.end_time,
        capacity: data.capacity,
        is_available: data.is_available,
      },
    },
  });

  res.json({
    success: true,
    message: "Slot kapasitas produksi berhasil diperbarui.",
    data: withRemainingCapacity(data as SlotRow),
  });
});
