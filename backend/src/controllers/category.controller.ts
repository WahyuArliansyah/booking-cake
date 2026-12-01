import { z } from "zod";
import { supabaseAdmin } from "../config/supabase";
import { AppError } from "../utils/app-error";
import { asyncHandler } from "../utils/async-handler";
import { recordAuditLog } from "../utils/audit-log";

/* ---------- Schema validasi ---------- */

const uuidParamSchema = z.string().uuid("ID kategori tidak valid");

const categoryNameSchema = z
  .string()
  .trim()
  .min(2, "Nama kategori minimal 2 karakter")
  .max(60, "Nama kategori maksimal 60 karakter");

const categoryDescriptionSchema = z
  .string()
  .trim()
  .max(300, "Deskripsi maksimal 300 karakter")
  .nullable()
  .optional();

const createCategorySchema = z.object({
  name: categoryNameSchema,
  description: categoryDescriptionSchema,
  is_active: z.boolean().optional().default(true),
});

const updateCategorySchema = z
  .object({
    name: categoryNameSchema.optional(),
    description: categoryDescriptionSchema,
    is_active: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Tidak ada data yang diubah",
  });

/* ---------- Handler ---------- */

// GET /api/categories (Publik — hanya kategori aktif untuk katalog)
export const listActiveCategories = asyncHandler(async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from("categories")
    .select("id, name, description, is_active, created_at")
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (error) throw new AppError(500, "Gagal memuat daftar kategori.");

  res.json({ success: true, data: data ?? [] });
});

// GET /api/categories/manage (Khusus Owner — semua kategori termasuk yang nonaktif)
export const listManageCategories = asyncHandler(async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from("categories")
    .select("id, name, description, is_active, created_at")
    .order("created_at", { ascending: false });

  if (error) throw new AppError(500, "Gagal memuat daftar kategori.");

  res.json({ success: true, data: data ?? [] });
});

// POST /api/categories (Khusus Owner)
export const createCategory = asyncHandler(async (req, res) => {
  const { name, description, is_active } = createCategorySchema.parse(req.body);

  // Cegah nama kategori kembar (tidak sensitif huruf besar/kecil)
  const { data: existing } = await supabaseAdmin
    .from("categories")
    .select("id")
    .ilike("name", name)
    .maybeSingle();

  if (existing) {
    throw new AppError(409, "Nama kategori sudah ada.");
  }

  const normalizedDescription =
    description && description.length > 0 ? description : null;

  const { data, error } = await supabaseAdmin
    .from("categories")
    .insert({
      name,
      description: normalizedDescription,
      is_active,
    })
    .select("id, name, description, is_active, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new AppError(409, "Nama kategori sudah ada.");
    }
    throw new AppError(500, "Gagal menambahkan kategori.");
  }

  await recordAuditLog({
    actorId: req.user!.id,
    action: "category.created",
    entityType: "category",
    entityId: data.id,
    metadata: { name: data.name, is_active: data.is_active },
  });

  res.status(201).json({
    success: true,
    message: "Kategori berhasil ditambahkan.",
    data,
  });
});

// PATCH /api/categories/:id (Khusus Owner)
export const updateCategory = asyncHandler(async (req, res) => {
  const id = uuidParamSchema.parse(req.params.id);
  const updates = updateCategorySchema.parse(req.body);

  const { data: current, error: findError } = await supabaseAdmin
    .from("categories")
    .select("id, name, description, is_active")
    .eq("id", id)
    .maybeSingle();

  if (findError) throw new AppError(500, "Gagal memeriksa data kategori.");
  if (!current) throw new AppError(404, "Kategori tidak ditemukan.");

  if (updates.name) {
    const { data: duplicate } = await supabaseAdmin
      .from("categories")
      .select("id")
      .ilike("name", updates.name)
      .neq("id", id)
      .maybeSingle();

    if (duplicate) {
      throw new AppError(409, "Nama kategori sudah digunakan.");
    }
  }

  const payload: Record<string, unknown> = {};
  if (updates.name !== undefined) payload.name = updates.name;
  if (updates.description !== undefined) {
    payload.description =
      updates.description && updates.description.length > 0
        ? updates.description
        : null;
  }
  if (updates.is_active !== undefined) payload.is_active = updates.is_active;

  const { data, error } = await supabaseAdmin
    .from("categories")
    .update(payload)
    .eq("id", id)
    .select("id, name, description, is_active, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new AppError(409, "Nama kategori sudah digunakan.");
    }
    throw new AppError(500, "Gagal memperbarui kategori.");
  }

  await recordAuditLog({
    actorId: req.user!.id,
    action: "category.updated",
    entityType: "category",
    entityId: data.id,
    metadata: {
      before: {
        name: current.name,
        description: current.description,
        is_active: current.is_active,
      },
      after: {
        name: data.name,
        description: data.description,
        is_active: data.is_active,
      },
    },
  });

  res.json({
    success: true,
    message: "Kategori berhasil diperbarui.",
    data,
  });
});
