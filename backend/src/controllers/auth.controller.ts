import { Session } from "@supabase/supabase-js";
import { z } from "zod";
import { env } from "../config/env";
import { createAuthClient, supabaseAdmin } from "../config/supabase";
import { AppError } from "../utils/app-error";
import { asyncHandler } from "../utils/async-handler";

/* ---------- Schema validasi ---------- */

const emailSchema = z.string().trim().toLowerCase().email("Format email tidak valid");
const phoneSchema = z
    .string()
    .trim()
    .regex(/^(\+62|62|0)8[0-9]{8,12}$/, "Nomor telepon tidak valid (contoh: 081234567890)");
const fullNameSchema = z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter")
    .max(50, "Nama maksimal 50 karakter")
    .regex(
        // Hanya boleh huruf (termasuk huruf beraksen), angka, spasi, titik, apostrof, dan strip
        /^[\p{L}\p{N} .'-]+$/u,
        "Nama hanya boleh berisi huruf, angka, spasi, titik, apostrof, dan strip"
    )
    .refine(
        (v) => !/\b(admin|administrator|owner|cashier|kasir)\b/i.test(v),
        "Nama tidak boleh menggunakan kata yang menyerupai peran pengelola toko"
    );
const registerSchema = z.object({
    full_name: fullNameSchema,
    email: emailSchema,
    password: z
        .string()
        .min(8, "Password minimal 8 karakter")
        .max(72, "Password maksimal 72 karakter")
        .regex(/[A-Za-z]/, "Password harus mengandung huruf")
        .regex(/[0-9]/, "Password harus mengandung angka"),
    phone: phoneSchema.optional(),
});

const loginSchema = z.object({
    email: emailSchema,
    password: z.string().min(1, "Password wajib diisi"),
});

const refreshSchema = z.object({ refresh_token: z.string().min(1) });
const forgotSchema = z.object({ email: emailSchema });

// Sengaja TIDAK ada field role/email: customer tidak boleh mengubahnya
const updateProfileSchema = z
    .object({
        full_name: z.string().trim().min(2).max(100).optional(),
        phone: phoneSchema.nullable().optional(),
        avatar_url: z.string().url().nullable().optional(),
    })
    .refine((v) => Object.keys(v).length > 0, { message: "Tidak ada data yang diubah" });

/* ---------- Helper ---------- */

const formatSession = (s: Session) => ({
    access_token: s.access_token,
    refresh_token: s.refresh_token,
    expires_in: s.expires_in,
    expires_at: s.expires_at,
});

/* ---------- Handler ---------- */

// Register
export const register = asyncHandler(async (req, res) => {
    const { full_name, email, password, phone } = registerSchema.parse(req.body);

    const { data, error } = await createAuthClient().auth.signUp({
        email,
        password,
        options: { data: { full_name, phone } },
    });

    if (error) {
        if (/already registered/i.test(error.message)) {
            throw new AppError(409, "Email sudah terdaftar.");
        }
        throw new AppError(400, error.message);
    }
    if (!data.user) throw new AppError(500, "Registrasi gagal. Coba lagi.");

    // Email sudah terdaftar (Supabase menyamarkan user bila email confirmation aktif)
    if (data.user.identities && data.user.identities.length === 0) {
        throw new AppError(409, "Email sudah terdaftar.");
    }

    const { error: profileError } = await supabaseAdmin.from("profiles").upsert(
        { id: data.user.id, full_name, email, phone: phone ?? null, role: "customer" },
        { onConflict: "id" }
    );

    if (profileError) {
        await supabaseAdmin.auth.admin.deleteUser(data.user.id); // hindari akun yatim tanpa profil
        throw new AppError(500, "Gagal membuat profil pengguna.");
    }

    res.status(201).json({
        success: true,
        message: data.session
            ? "Registrasi berhasil."
            : "Registrasi berhasil. Silakan cek email untuk verifikasi.",
        data: {
            user: { id: data.user.id, email, full_name, role: "customer" },
            session: data.session ? formatSession(data.session) : null,
            requires_email_confirmation: !data.session,
        },
    });
});

// POST /api/auth/login
export const login = asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);

    const { data, error } = await createAuthClient().auth.signInWithPassword({ email, password });
    if (error || !data.session || !data.user) {
        if (error && /confirm/i.test(error.message)) {
            throw new AppError(403, "Email belum diverifikasi. Silakan cek inbox Anda.");
        }
        throw new AppError(401, "Email atau password salah."); // pesan generik, cegah user enumeration
    }

    const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("id, email, full_name, phone, role, avatar_url")
        .eq("id", data.user.id)
        .single();

    if (!profile) throw new AppError(403, "Profil pengguna tidak ditemukan.");

    res.json({
        success: true,
        message: "Login berhasil.",
        data: { user: profile, session: formatSession(data.session) },
    });
});

// POST /api/auth/refresh
export const refresh = asyncHandler(async (req, res) => {
    const { refresh_token } = refreshSchema.parse(req.body);

    const { data, error } = await createAuthClient().auth.refreshSession({ refresh_token });
    if (error || !data.session) {
        throw new AppError(401, "Sesi berakhir. Silakan login kembali.");
    }

    res.json({ success: true, data: { session: formatSession(data.session) } });
});

// POST /api/auth/forgot-password  (selalu respons sama agar email tidak bisa ditebak)
export const forgotPassword = asyncHandler(async (req, res) => {
    const { email } = forgotSchema.parse(req.body);

    await createAuthClient().auth.resetPasswordForEmail(email, {
        redirectTo: `${env.FRONTEND_URL}/reset-password`,
    });

    res.json({
        success: true,
        message: "Jika email terdaftar, tautan reset password telah dikirim.",
    });
});

// POST /api/auth/logout
export const logout = asyncHandler(async (req, res) => {
    await supabaseAdmin.auth.admin.signOut(req.accessToken!);
    res.json({ success: true, message: "Logout berhasil." });
});

// GET /api/auth/me
export const getMe = asyncHandler(async (req, res) => {
    const { data, error } = await supabaseAdmin
        .from("profiles")
        .select("id, email, full_name, phone, role, avatar_url, created_at")
        .eq("id", req.user!.id)
        .single();

    if (error || !data) throw new AppError(404, "Profil tidak ditemukan.");
    res.json({ success: true, data });
});

// PATCH /api/auth/me
export const updateMe = asyncHandler(async (req, res) => {
    const updates = updateProfileSchema.parse(req.body);

    const { data, error } = await supabaseAdmin
        .from("profiles")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", req.user!.id)
        .select("id, email, full_name, phone, role, avatar_url")
        .single();

    if (error || !data) throw new AppError(500, "Gagal memperbarui profil.");
    res.json({ success: true, message: "Profil diperbarui.", data });
});