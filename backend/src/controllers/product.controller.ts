import crypto from "node:crypto";
import { z } from "zod";
import { env } from "../config/env";
import { supabaseAdmin } from "../config/supabase";
import { detectImageExtension } from "../middleware/upload.middleware";
import { AppError } from "../utils/app-error";
import { asyncHandler } from "../utils/async-handler";
import { recordAuditLog } from "../utils/audit-log";

/* ---------- Schema validasi ---------- */

const uuidSchema = z.string().uuid("Format ID tidak valid");

const productNameSchema = z
  .string()
  .trim()
  .min(2, "Nama produk minimal 2 karakter")
  .max(120, "Nama produk maksimal 120 karakter");

const optionalTextSchema = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter`)
    .nullable()
    .optional();

const nonNegativePriceSchema = z
  .number({ message: "Harga harus berupa angka" })
  .min(0, "Harga tidak boleh negatif")
  .finite("Harga tidak valid");

const createProductSchema = z.object({
  category_id: z.string().uuid("Kategori tidak valid"),
  name: productNameSchema,
  description: optionalTextSchema(2000, "Deskripsi produk"),
  base_price: nonNegativePriceSchema,
  is_preorder_available: z.boolean().optional().default(false),
  is_active: z.boolean().optional().default(true),
});

const updateProductSchema = z
  .object({
    category_id: z.string().uuid("Kategori tidak valid").optional(),
    name: productNameSchema.optional(),
    description: optionalTextSchema(2000, "Deskripsi produk"),
    base_price: nonNegativePriceSchema.optional(),
    is_preorder_available: z.boolean().optional(),
    is_active: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Tidak ada data produk yang diubah",
  });

const createVariantSchema = z.object({
  variant_name: z
    .string()
    .trim()
    .min(1, "Nama varian wajib diisi")
    .max(80, "Nama varian maksimal 80 karakter"),
  size: optionalTextSchema(40, "Ukuran"),
  flavor: optionalTextSchema(60, "Rasa"),
  additional_price: nonNegativePriceSchema.optional().default(0),
  stock_quantity: z
    .number({ message: "Stok harus berupa angka" })
    .int("Stok harus bilangan bulat")
    .min(0, "Stok Ready Stock tidak boleh negatif")
    .default(0),
  is_active: z.boolean().optional().default(true),
});

const updateVariantSchema = z
  .object({
    variant_name: z
      .string()
      .trim()
      .min(1, "Nama varian wajib diisi")
      .max(80, "Nama varian maksimal 80 karakter")
      .optional(),
    size: optionalTextSchema(40, "Ukuran"),
    flavor: optionalTextSchema(60, "Rasa"),
    additional_price: nonNegativePriceSchema.optional(),
    stock_quantity: z
      .number({ message: "Stok harus berupa angka" })
      .int("Stok harus bilangan bulat")
      .min(0, "Stok Ready Stock tidak boleh negatif")
      .optional(),
    is_active: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Tidak ada data varian yang diubah",
  });

/* ---------- Helper ---------- */

const PRODUCT_SELECT = `
  id,
  category_id,
  name,
  description,
  base_price,
  is_preorder_available,
  is_active,
  created_at,
  updated_at,
  categories ( id, name, is_active ),
  product_variants (
    id,
    product_id,
    variant_name,
    size,
    flavor,
    additional_price,
    stock_quantity,
    is_active,
    updated_at
  ),
  product_images (
    id,
    product_id,
    image_url,
    is_primary,
    created_at
  )
`;

const normalizeNullableText = (val?: string | null) =>
  val && val.length > 0 ? val : null;

async function ensureCategoryExists(categoryId: string) {
  const { data, error } = await supabaseAdmin
    .from("categories")
    .select("id")
    .eq("id", categoryId)
    .maybeSingle();

  if (error) throw new AppError(500, "Gagal memeriksa kategori.");
  if (!data) throw new AppError(404, "Kategori tidak ditemukan.");
}

async function ensureProductExists(productId: string) {
  const { data, error } = await supabaseAdmin
    .from("products")
    .select("id, name, category_id, base_price, is_preorder_available, is_active")
    .eq("id", productId)
    .maybeSingle();

  if (error) throw new AppError(500, "Gagal memeriksa data produk.");
  if (!data) throw new AppError(404, "Produk tidak ditemukan.");
  return data;
}

/** Mengambil path objek di Supabase Storage dari public URL agar bisa dihapus. */
function extractStoragePath(publicUrl: string): string | null {
  const marker = `/storage/v1/object/public/${env.SUPABASE_PRODUCT_BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(publicUrl.slice(idx + marker.length));
}

/* ---------- Handler Publik (Katalog Customer) ---------- */

// GET /api/products — Katalog produk aktif (filter opsional category_id & search)
export const listActiveProducts = asyncHandler(async (req, res) => {
  const categoryId =
    typeof req.query.category_id === "string" && req.query.category_id.trim()
      ? uuidSchema.parse(req.query.category_id.trim())
      : null;
  const search =
    typeof req.query.search === "string" ? req.query.search.trim() : "";

  let query = supabaseAdmin
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (categoryId) {
    query = query.eq("category_id", categoryId);
  }
  if (search) {
    query = query.ilike("name", `%${search}%`);
  }

  const { data, error } = await query;
  if (error) throw new AppError(500, "Gagal memuat katalog produk.");

  // Hanya tampilkan produk yang kategorinya juga aktif, serta varian aktif
  const filtered = (data ?? [])
    .filter((p) => {
      const cat = Array.isArray(p.categories) ? p.categories[0] : p.categories;
      return !cat || cat.is_active;
    })
    .map((p) => ({
      ...p,
      product_variants: (p.product_variants ?? []).filter((v) => v.is_active),
    }));

  res.json({ success: true, data: filtered });
});

// GET /api/products/:id — Detail produk aktif untuk Customer
export const getActiveProductById = asyncHandler(async (req, res) => {
  const id = uuidSchema.parse(req.params.id);

  const { data, error } = await supabaseAdmin
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();

  if (error) throw new AppError(500, "Gagal memuat detail produk.");
  if (!data) throw new AppError(404, "Produk tidak ditemukan atau tidak aktif.");

  res.json({
    success: true,
    data: {
      ...data,
      product_variants: (data.product_variants ?? []).filter((v) => v.is_active),
    },
  });
});

/* ---------- Handler Khusus Owner ---------- */

// GET /api/products/manage — Semua produk (aktif & nonaktif) beserta varian, stok, dan foto
export const listManageProducts = asyncHandler(async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from("products")
    .select(PRODUCT_SELECT)
    .order("created_at", { ascending: false });

  if (error) throw new AppError(500, "Gagal memuat daftar produk.");

  res.json({ success: true, data: data ?? [] });
});

// POST /api/products — Tambah produk baru
export const createProduct = asyncHandler(async (req, res) => {
  const input = createProductSchema.parse(req.body);
  await ensureCategoryExists(input.category_id);

  const { data, error } = await supabaseAdmin
    .from("products")
    .insert({
      category_id: input.category_id,
      name: input.name,
      description: normalizeNullableText(input.description),
      base_price: input.base_price,
      is_preorder_available: input.is_preorder_available,
      is_active: input.is_active,
    })
    .select(PRODUCT_SELECT)
    .single();

  if (error || !data) {
    throw new AppError(500, "Gagal menambahkan produk.");
  }

  await recordAuditLog({
    actorId: req.user!.id,
    action: "product.created",
    entityType: "product",
    entityId: data.id,
    metadata: {
      name: data.name,
      category_id: data.category_id,
      base_price: data.base_price,
      is_preorder_available: data.is_preorder_available,
      is_active: data.is_active,
    },
  });

  res.status(201).json({
    success: true,
    message: "Produk berhasil ditambahkan.",
    data,
  });
});

// PATCH /api/products/:id — Edit produk atau aktif/nonaktifkan produk
export const updateProduct = asyncHandler(async (req, res) => {
  const id = uuidSchema.parse(req.params.id);
  const updates = updateProductSchema.parse(req.body);

  const current = await ensureProductExists(id);
  if (updates.category_id) {
    await ensureCategoryExists(updates.category_id);
  }

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.category_id !== undefined) payload.category_id = updates.category_id;
  if (updates.name !== undefined) payload.name = updates.name;
  if (updates.description !== undefined) {
    payload.description = normalizeNullableText(updates.description);
  }
  if (updates.base_price !== undefined) payload.base_price = updates.base_price;
  if (updates.is_preorder_available !== undefined) {
    payload.is_preorder_available = updates.is_preorder_available;
  }
  if (updates.is_active !== undefined) payload.is_active = updates.is_active;

  const { data, error } = await supabaseAdmin
    .from("products")
    .update(payload)
    .eq("id", id)
    .select(PRODUCT_SELECT)
    .single();

  if (error || !data) {
    throw new AppError(500, "Gagal memperbarui produk.");
  }

  await recordAuditLog({
    actorId: req.user!.id,
    action: "product.updated",
    entityType: "product",
    entityId: data.id,
    metadata: {
      before: current,
      after: {
        name: data.name,
        category_id: data.category_id,
        base_price: data.base_price,
        is_preorder_available: data.is_preorder_available,
        is_active: data.is_active,
      },
    },
  });

  res.json({
    success: true,
    message: "Produk berhasil diperbarui.",
    data,
  });
});

/* ---------- Manajemen Varian & Stok Ready Stock ---------- */

// POST /api/products/:id/variants — Tambah varian + stok Ready Stock
export const createVariant = asyncHandler(async (req, res) => {
  const productId = uuidSchema.parse(req.params.id);
  const input = createVariantSchema.parse(req.body);

  await ensureProductExists(productId);

  const { data, error } = await supabaseAdmin
    .from("product_variants")
    .insert({
      product_id: productId,
      variant_name: input.variant_name,
      size: normalizeNullableText(input.size),
      flavor: normalizeNullableText(input.flavor),
      additional_price: input.additional_price,
      stock_quantity: input.stock_quantity,
      is_active: input.is_active,
    })
    .select("id, product_id, variant_name, size, flavor, additional_price, stock_quantity, is_active, updated_at")
    .single();

  if (error || !data) {
    throw new AppError(500, "Gagal menambahkan varian produk.");
  }

  await recordAuditLog({
    actorId: req.user!.id,
    action: "product_variant.created",
    entityType: "product_variant",
    entityId: data.id,
    metadata: {
      product_id: productId,
      variant_name: data.variant_name,
      stock_quantity: data.stock_quantity,
      additional_price: data.additional_price,
    },
  });

  res.status(201).json({
    success: true,
    message: "Varian produk berhasil ditambahkan.",
    data,
  });
});

// PATCH /api/products/:id/variants/:variantId — Edit varian atau perbarui stok Ready Stock
export const updateVariant = asyncHandler(async (req, res) => {
  const productId = uuidSchema.parse(req.params.id);
  const variantId = uuidSchema.parse(req.params.variantId);
  const updates = updateVariantSchema.parse(req.body);

  const { data: current, error: findError } = await supabaseAdmin
    .from("product_variants")
    .select("id, product_id, variant_name, size, flavor, additional_price, stock_quantity, is_active")
    .eq("id", variantId)
    .eq("product_id", productId)
    .maybeSingle();

  if (findError) throw new AppError(500, "Gagal memeriksa varian produk.");
  if (!current) throw new AppError(404, "Varian produk tidak ditemukan.");

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.variant_name !== undefined) payload.variant_name = updates.variant_name;
  if (updates.size !== undefined) payload.size = normalizeNullableText(updates.size);
  if (updates.flavor !== undefined) payload.flavor = normalizeNullableText(updates.flavor);
  if (updates.additional_price !== undefined) {
    payload.additional_price = updates.additional_price;
  }
  if (updates.stock_quantity !== undefined) payload.stock_quantity = updates.stock_quantity;
  if (updates.is_active !== undefined) payload.is_active = updates.is_active;

  const { data, error } = await supabaseAdmin
    .from("product_variants")
    .update(payload)
    .eq("id", variantId)
    .eq("product_id", productId)
    .select("id, product_id, variant_name, size, flavor, additional_price, stock_quantity, is_active, updated_at")
    .single();

  if (error || !data) {
    throw new AppError(500, "Gagal memperbarui varian produk.");
  }

  await recordAuditLog({
    actorId: req.user!.id,
    action: "product_variant.updated",
    entityType: "product_variant",
    entityId: data.id,
    metadata: {
      product_id: productId,
      before: {
        variant_name: current.variant_name,
        stock_quantity: current.stock_quantity,
        additional_price: current.additional_price,
        is_active: current.is_active,
      },
      after: {
        variant_name: data.variant_name,
        stock_quantity: data.stock_quantity,
        additional_price: data.additional_price,
        is_active: data.is_active,
      },
    },
  });

  res.json({
    success: true,
    message: "Varian produk berhasil diperbarui.",
    data,
  });
});

/* ---------- Manajemen Foto Produk (Supabase Storage) ---------- */

// POST /api/products/:id/images — Upload foto produk ke Supabase Storage
export const uploadProductImage = asyncHandler(async (req, res) => {
  const productId = uuidSchema.parse(req.params.id);
  await ensureProductExists(productId);

  if (!req.file) {
    throw new AppError(400, "File gambar wajib diunggah (field: image).");
  }

  const ext = detectImageExtension(req.file.buffer, req.file.mimetype);
  if (!ext) {
    throw new AppError(400, "Isi file tidak cocok dengan format gambar JPG, PNG, atau WebP.");
  }

  const storagePath = `products/${productId}/${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await supabaseAdmin.storage
    .from(env.SUPABASE_PRODUCT_BUCKET)
    .upload(storagePath, req.file.buffer, {
      contentType: req.file.mimetype,
      upsert: false,
    });

  if (uploadError) {
    throw new AppError(500, `Gagal mengunggah gambar ke Storage: ${uploadError.message}`);
  }

  const { data: urlData } = supabaseAdmin.storage
    .from(env.SUPABASE_PRODUCT_BUCKET)
    .getPublicUrl(storagePath);

  const wantsPrimary =
    req.body?.is_primary === true || req.body?.is_primary === "true";

  // Jika belum ada foto sama sekali, otomatis jadikan foto utama
  const { count } = await supabaseAdmin
    .from("product_images")
    .select("id", { count: "exact", head: true })
    .eq("product_id", productId);

  const isPrimary = wantsPrimary || (count ?? 0) === 0;

  if (isPrimary) {
    await supabaseAdmin
      .from("product_images")
      .update({ is_primary: false })
      .eq("product_id", productId);
  }

  const { data, error } = await supabaseAdmin
    .from("product_images")
    .insert({
      product_id: productId,
      image_url: urlData.publicUrl,
      is_primary: isPrimary,
    })
    .select("id, product_id, image_url, is_primary, created_at")
    .single();

  if (error || !data) {
    // Hapus file di Storage jika penyimpanan metadata ke DB gagal
    await supabaseAdmin.storage.from(env.SUPABASE_PRODUCT_BUCKET).remove([storagePath]);
    throw new AppError(500, "Gagal menyimpan data gambar produk.");
  }

  await recordAuditLog({
    actorId: req.user!.id,
    action: "product_image.uploaded",
    entityType: "product_image",
    entityId: data.id,
    metadata: { product_id: productId, is_primary: data.is_primary },
  });

  res.status(201).json({
    success: true,
    message: "Foto produk berhasil diunggah.",
    data,
  });
});

// PATCH /api/products/:id/images/:imageId/primary — Jadikan foto utama
export const setPrimaryProductImage = asyncHandler(async (req, res) => {
  const productId = uuidSchema.parse(req.params.id);
  const imageId = uuidSchema.parse(req.params.imageId);

  const { data: target, error: findError } = await supabaseAdmin
    .from("product_images")
    .select("id")
    .eq("id", imageId)
    .eq("product_id", productId)
    .maybeSingle();

  if (findError) throw new AppError(500, "Gagal memeriksa gambar produk.");
  if (!target) throw new AppError(404, "Gambar produk tidak ditemukan.");

  await supabaseAdmin
    .from("product_images")
    .update({ is_primary: false })
    .eq("product_id", productId);

  const { data, error } = await supabaseAdmin
    .from("product_images")
    .update({ is_primary: true })
    .eq("id", imageId)
    .eq("product_id", productId)
    .select("id, product_id, image_url, is_primary, created_at")
    .single();

  if (error || !data) {
    throw new AppError(500, "Gagal mengubah foto utama produk.");
  }

  await recordAuditLog({
    actorId: req.user!.id,
    action: "product_image.primary_updated",
    entityType: "product_image",
    entityId: data.id,
    metadata: { product_id: productId },
  });

  res.json({
    success: true,
    message: "Foto utama produk diperbarui.",
    data,
  });
});

// DELETE /api/products/:id/images/:imageId — Hapus foto produk
export const deleteProductImage = asyncHandler(async (req, res) => {
  const productId = uuidSchema.parse(req.params.id);
  const imageId = uuidSchema.parse(req.params.imageId);

  const { data: target, error: findError } = await supabaseAdmin
    .from("product_images")
    .select("id, image_url, is_primary")
    .eq("id", imageId)
    .eq("product_id", productId)
    .maybeSingle();

  if (findError) throw new AppError(500, "Gagal memeriksa gambar produk.");
  if (!target) throw new AppError(404, "Gambar produk tidak ditemukan.");

  const { error: deleteError } = await supabaseAdmin
    .from("product_images")
    .delete()
    .eq("id", imageId)
    .eq("product_id", productId);

  if (deleteError) {
    throw new AppError(500, "Gagal menghapus gambar produk.");
  }

  const storagePath = extractStoragePath(target.image_url);
  if (storagePath) {
    await supabaseAdmin.storage.from(env.SUPABASE_PRODUCT_BUCKET).remove([storagePath]);
  }

  // Jika foto utama yang dihapus, promosikan foto lain yang masih ada
  if (target.is_primary) {
    const { data: nextImage } = await supabaseAdmin
      .from("product_images")
      .select("id")
      .eq("product_id", productId)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (nextImage) {
      await supabaseAdmin
        .from("product_images")
        .update({ is_primary: true })
        .eq("id", nextImage.id);
    }
  }

  await recordAuditLog({
    actorId: req.user!.id,
    action: "product_image.deleted",
    entityType: "product_image",
    entityId: imageId,
    metadata: { product_id: productId },
  });

  res.json({
    success: true,
    message: "Foto produk berhasil dihapus.",
  });
});
