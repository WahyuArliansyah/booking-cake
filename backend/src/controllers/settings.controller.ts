import { z } from "zod";
import {
  getStoreSettings,
  updateStoreSettings,
} from "../services/settings.service";
import { asyncHandler } from "../utils/async-handler";
import { recordAuditLog } from "../utils/audit-log";

const updateSettingsSchema = z
  .object({
    store_name: z
      .string()
      .trim()
      .min(2, "Nama toko minimal 2 karakter")
      .max(100, "Nama toko maksimal 100 karakter")
      .optional(),
    store_tagline: z
      .string()
      .trim()
      .min(2, "Tagline toko minimal 2 karakter")
      .max(150, "Tagline toko maksimal 150 karakter")
      .optional(),
    contact_phone: z
      .string()
      .trim()
      .max(30, "Nomor telepon maksimal 30 karakter")
      .nullable()
      .optional(),
    store_address: z
      .string()
      .trim()
      .max(500, "Alamat toko maksimal 500 karakter")
      .nullable()
      .optional(),
    opening_hours: z
      .string()
      .trim()
      .min(3, "Jam operasional minimal 3 karakter")
      .max(100, "Jam operasional maksimal 100 karakter")
      .optional(),
    reservation_expiry_minutes: z
      .number({ message: "Batas waktu reservasi harus berupa angka" })
      .int("Batas waktu reservasi harus bilangan bulat")
      .min(5, "Batas waktu reservasi minimal 5 menit")
      .max(1440, "Batas waktu reservasi maksimal 1440 menit (24 jam)")
      .optional(),
    min_preorder_days: z
      .number({ message: "Minimal hari Pre-order harus berupa angka" })
      .int("Minimal hari Pre-order harus bilangan bulat")
      .min(0, "Minimal hari Pre-order tidak boleh negatif")
      .max(30, "Minimal hari Pre-order maksimal 30 hari")
      .optional(),
    dp_refund_policy: z
      .string()
      .trim()
      .min(10, "Kebijakan pengembalian DP minimal 10 karakter")
      .max(1000, "Kebijakan pengembalian DP maksimal 1000 karakter")
      .optional(),
    late_pickup_policy: z
      .string()
      .trim()
      .min(10, "Kebijakan keterlambatan ambil minimal 10 karakter")
      .max(1000, "Kebijakan keterlambatan ambil maksimal 1000 karakter")
      .optional(),
    simulation_bank_name: z
      .string()
      .trim()
      .min(2, "Nama bank simulasi minimal 2 karakter")
      .max(80, "Nama bank simulasi maksimal 80 karakter")
      .optional(),
    simulation_account_number: z
      .string()
      .trim()
      .min(4, "Nomor rekening simulasi minimal 4 karakter")
      .max(60, "Nomor rekening simulasi maksimal 60 karakter")
      .optional(),
    simulation_account_holder: z
      .string()
      .trim()
      .min(2, "Nama pemilik rekening simulasi minimal 2 karakter")
      .max(120, "Nama pemilik rekening simulasi maksimal 120 karakter")
      .optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Tidak ada pengaturan toko yang diubah",
  });

// GET /api/settings/public — Informasi & kebijakan operasional publik untuk Customer
export const getPublicSettings = asyncHandler(async (_req, res) => {
  const s = await getStoreSettings();

  res.json({
    success: true,
    data: {
      store_name: s.store_name,
      store_tagline: s.store_tagline,
      contact_phone: s.contact_phone,
      store_address: s.store_address,
      opening_hours: s.opening_hours,
      reservation_expiry_minutes: s.reservation_expiry_minutes,
      min_preorder_days: s.min_preorder_days,
      dp_refund_policy: s.dp_refund_policy,
      late_pickup_policy: s.late_pickup_policy,
    },
  });
});

// GET /api/settings — Pengaturan lengkap toko (khusus Owner)
export const getManageSettings = asyncHandler(async (_req, res) => {
  const settings = await getStoreSettings();
  res.json({ success: true, data: settings });
});

// PATCH /api/settings — Perbarui pengaturan toko & aturan operasional (khusus Owner)
export const updateSettings = asyncHandler(async (req, res) => {
  const input = updateSettingsSchema.parse(req.body);
  const ownerId = req.user!.id;

  const updated = await updateStoreSettings(input, ownerId);

  await recordAuditLog({
    actorId: ownerId,
    action: "settings.updated",
    entityType: "store_settings",
    entityId: updated.id,
    metadata: {
      updated_fields: Object.keys(input),
      reservation_expiry_minutes: updated.reservation_expiry_minutes,
      min_preorder_days: updated.min_preorder_days,
    },
  });

  res.json({
    success: true,
    message: "Pengaturan toko berhasil diperbarui.",
    data: updated,
  });
});
