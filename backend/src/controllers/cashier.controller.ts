import { z } from "zod";
import { supabaseAdmin } from "../config/supabase";
import { AppError } from "../utils/app-error";
import { asyncHandler } from "../utils/async-handler";
import { recordAuditLog } from "../utils/audit-log";

/* ---------- Schema Validasi ---------- */

const uuidSchema = z.string().uuid("Format ID akun kasir tidak valid");

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Format email tidak valid");

const phoneSchema = z
  .string()
  .trim()
  .regex(
    /^(\+62|62|0)8[0-9]{8,12}$/,
    "Nomor telepon tidak valid (contoh: 081234567890)"
  );

const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Nama minimal 2 karakter")
  .max(100, "Nama maksimal 100 karakter")
  .regex(
    /^[\p{L}\p{N} .'-]+$/u,
    "Nama hanya boleh berisi huruf, angka, spasi, titik, apostrof, dan strip"
  );

const passwordSchema = z
  .string()
  .min(8, "Password minimal 8 karakter")
  .max(72, "Password maksimal 72 karakter")
  .regex(/[A-Za-z]/, "Password harus mengandung huruf")
  .regex(/[0-9]/, "Password harus mengandung angka");

const listCashiersQuerySchema = z.object({
  status: z.enum(["active", "inactive"]).optional(),
  search: z.string().trim().max(100).optional(),
});

const createCashierSchema = z.object({
  full_name: fullNameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: phoneSchema.nullable().optional(),
});

const updateCashierSchema = z
  .object({
    full_name: fullNameSchema.optional(),
    phone: phoneSchema.nullable().optional(),
    password: passwordSchema.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Tidak ada data akun kasir yang diubah",
  });

const toggleCashierStatusSchema = z.object({
  is_active: z.boolean({
    message: "Status aktif harus berupa nilai boolean",
  }),
});

/* ---------- Helper Internal ---------- */

interface CashierProfileRow {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string | null;
}

function isUserBanned(bannedUntil?: string | null): boolean {
  if (!bannedUntil) return false;
  const ts = Date.parse(bannedUntil);
  return !Number.isNaN(ts) && ts > Date.now();
}

async function listAllAuthUsersMap() {
  const map = new Map<
    string,
    { banned_until?: string | null; last_sign_in_at?: string | null }
  >();

  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage,
    });

    if (error) {
      throw new AppError(500, "Gagal memeriksa status autentikasi akun kasir.");
    }

    const users = data?.users ?? [];
    for (const u of users) {
      map.set(u.id, {
        banned_until: (u as { banned_until?: string | null }).banned_until ?? null,
        last_sign_in_at: u.last_sign_in_at ?? null,
      });
    }

    if (users.length < perPage) break;
    page += 1;
  }

  return map;
}

async function getCashierProfileOrThrow(id: string): Promise<CashierProfileRow> {
  const { data: profile, error } = await supabaseAdmin
    .from("profiles")
    .select("id, full_name, email, phone, role, avatar_url, created_at, updated_at")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new AppError(500, "Gagal memeriksa data akun kasir.");
  if (!profile) throw new AppError(404, "Akun kasir tidak ditemukan.");
  if (profile.role !== "cashier") {
    throw new AppError(
      400,
      "Akun ini bukan berperan sebagai kasir dan tidak dapat dikelola dari menu ini."
    );
  }

  return profile as CashierProfileRow;
}

/* ---------- Handler Khusus Owner ---------- */

// GET /api/cashiers — Daftar seluruh akun Cashier + status aktif/nonaktif
export const listCashiers = asyncHandler(async (req, res) => {
  const queryParams = listCashiersQuerySchema.parse(req.query);

  const [{ data: profiles, error }, authUsersMap] = await Promise.all([
    supabaseAdmin
      .from("profiles")
      .select("id, full_name, email, phone, role, avatar_url, created_at, updated_at")
      .eq("role", "cashier")
      .order("created_at", { ascending: false }),
    listAllAuthUsersMap(),
  ]);

  if (error) {
    throw new AppError(500, "Gagal memuat daftar akun kasir.");
  }

  const allCashiers = (profiles ?? []).map((p) => {
    const authInfo = authUsersMap.get(p.id);
    const isActive = !isUserBanned(authInfo?.banned_until);
    return {
      id: p.id,
      full_name: p.full_name,
      email: p.email,
      phone: p.phone,
      role: p.role,
      avatar_url: p.avatar_url,
      is_active: isActive,
      last_sign_in_at: authInfo?.last_sign_in_at ?? null,
      created_at: p.created_at,
      updated_at: p.updated_at,
    };
  });

  const searchTerm = queryParams.search?.toLowerCase();
  const filtered = allCashiers.filter((c) => {
    if (queryParams.status === "active" && !c.is_active) return false;
    if (queryParams.status === "inactive" && c.is_active) return false;
    if (!searchTerm) return true;
    return (
      c.full_name.toLowerCase().includes(searchTerm) ||
      c.email.toLowerCase().includes(searchTerm) ||
      (c.phone?.toLowerCase().includes(searchTerm) ?? false)
    );
  });

  const activeCount = allCashiers.filter((c) => c.is_active).length;

  res.json({
    success: true,
    data: {
      cashiers: filtered,
      summary: {
        total: allCashiers.length,
        active: activeCount,
        inactive: allCashiers.length - activeCount,
      },
    },
  });
});

// POST /api/cashiers — Owner membuat akun Cashier baru (PRD §4.3 & §11 FR-14)
export const createCashier = asyncHandler(async (req, res) => {
  const input = createCashierSchema.parse(req.body);
  const ownerId = req.user!.id;

  const { data: existingProfile, error: dupErr } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("email", input.email)
    .maybeSingle();

  if (dupErr) throw new AppError(500, "Gagal memeriksa ketersediaan email.");
  if (existingProfile) {
    throw new AppError(409, "Email sudah terdaftar pada akun lain.");
  }

  const { data: createdAuth, error: authErr } =
    await supabaseAdmin.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: {
        full_name: input.full_name,
        phone: input.phone ?? null,
      },
    });

  if (authErr || !createdAuth.user) {
    if (authErr && /already|registered|exists/i.test(authErr.message)) {
      throw new AppError(409, "Email sudah terdaftar.");
    }
    throw new AppError(
      400,
      authErr?.message ?? "Gagal membuat akun autentikasi kasir."
    );
  }

  const newUserId = createdAuth.user.id;
  const nowIso = new Date().toISOString();

  const { data: insertedProfile, error: profileErr } = await supabaseAdmin
    .from("profiles")
    .upsert(
      {
        id: newUserId,
        full_name: input.full_name,
        email: input.email,
        phone: input.phone ?? null,
        role: "cashier",
        updated_at: nowIso,
      },
      { onConflict: "id" }
    )
    .select("id, full_name, email, phone, role, avatar_url, created_at, updated_at")
    .single();

  if (profileErr || !insertedProfile) {
    // Hindari akun yatim di auth.users jika gagal menyimpan profil
    await supabaseAdmin.auth.admin.deleteUser(newUserId);
    throw new AppError(500, "Gagal menyimpan profil akun kasir.");
  }

  await recordAuditLog({
    actorId: ownerId,
    action: "cashier.created",
    entityType: "profile",
    entityId: newUserId,
    metadata: {
      full_name: input.full_name,
      email: input.email,
      phone: input.phone ?? null,
    },
  });

  res.status(201).json({
    success: true,
    message: `Akun Cashier ${input.full_name} berhasil dibuat dan langsung aktif.`,
    data: {
      ...insertedProfile,
      is_active: true,
      last_sign_in_at: null,
    },
  });
});

// PATCH /api/cashiers/:id — Owner ubah profil atau reset password Cashier
export const updateCashier = asyncHandler(async (req, res) => {
  const cashierId = uuidSchema.parse(req.params.id);
  const input = updateCashierSchema.parse(req.body);
  const ownerId = req.user!.id;

  const existing = await getCashierProfileOrThrow(cashierId);
  const nowIso = new Date().toISOString();

  const authUpdates: {
    password?: string;
    user_metadata?: Record<string, unknown>;
  } = {};

  if (input.password) {
    authUpdates.password = input.password;
  }
  if (input.full_name !== undefined || input.phone !== undefined) {
    authUpdates.user_metadata = {
      full_name: input.full_name ?? existing.full_name,
      phone: input.phone !== undefined ? input.phone : existing.phone,
    };
  }

  let bannedUntil: string | null = null;
  let lastSignInAt: string | null = null;

  if (Object.keys(authUpdates).length > 0) {
    const { data: updatedAuth, error: authErr } =
      await supabaseAdmin.auth.admin.updateUserById(cashierId, authUpdates);
    if (authErr || !updatedAuth.user) {
      throw new AppError(
        400,
        authErr?.message ?? "Gagal memperbarui kredensial akun kasir."
      );
    }
    bannedUntil =
      (updatedAuth.user as { banned_until?: string | null }).banned_until ?? null;
    lastSignInAt = updatedAuth.user.last_sign_in_at ?? null;
  } else {
    const { data: authData } = await supabaseAdmin.auth.admin.getUserById(cashierId);
    bannedUntil =
      (authData.user as { banned_until?: string | null } | null)?.banned_until ??
      null;
    lastSignInAt = authData.user?.last_sign_in_at ?? null;
  }

  const profileUpdates: Record<string, unknown> = { updated_at: nowIso };
  if (input.full_name !== undefined) profileUpdates.full_name = input.full_name;
  if (input.phone !== undefined) profileUpdates.phone = input.phone;

  const { data: updatedProfile, error: profErr } = await supabaseAdmin
    .from("profiles")
    .update(profileUpdates)
    .eq("id", cashierId)
    .eq("role", "cashier")
    .select("id, full_name, email, phone, role, avatar_url, created_at, updated_at")
    .single();

  if (profErr || !updatedProfile) {
    throw new AppError(500, "Gagal memperbarui data profil kasir.");
  }

  await recordAuditLog({
    actorId: ownerId,
    action: "cashier.updated",
    entityType: "profile",
    entityId: cashierId,
    metadata: {
      full_name: updatedProfile.full_name,
      phone: updatedProfile.phone,
      password_reset: Boolean(input.password),
    },
  });

  res.json({
    success: true,
    message: input.password
      ? "Data dan password baru kasir berhasil disimpan."
      : "Data akun kasir berhasil diperbarui.",
    data: {
      ...updatedProfile,
      is_active: !isUserBanned(bannedUntil),
      last_sign_in_at: lastSignInAt,
    },
  });
});

// PATCH /api/cashiers/:id/status — Owner aktifkan atau nonaktifkan akun Cashier
export const toggleCashierStatus = asyncHandler(async (req, res) => {
  const cashierId = uuidSchema.parse(req.params.id);
  const { is_active } = toggleCashierStatusSchema.parse(req.body);
  const ownerId = req.user!.id;

  const existing = await getCashierProfileOrThrow(cashierId);

  const { data: updatedAuth, error: banErr } =
    await supabaseAdmin.auth.admin.updateUserById(cashierId, {
      ban_duration: is_active ? "none" : "876000h",
    });

  if (banErr || !updatedAuth.user) {
    throw new AppError(
      500,
      banErr?.message ?? "Gagal mengubah status aktif akun kasir."
    );
  }

  await supabaseAdmin
    .from("profiles")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", cashierId);

  await recordAuditLog({
    actorId: ownerId,
    action: is_active ? "cashier.activated" : "cashier.deactivated",
    entityType: "profile",
    entityId: cashierId,
    metadata: {
      full_name: existing.full_name,
      email: existing.email,
      is_active,
    },
  });

  res.json({
    success: true,
    message: is_active
      ? `Akun kasir ${existing.full_name} berhasil diaktifkan kembali.`
      : `Akun kasir ${existing.full_name} berhasil dinonaktifkan.`,
    data: {
      ...existing,
      is_active,
      last_sign_in_at: updatedAuth.user.last_sign_in_at ?? null,
    },
  });
});
