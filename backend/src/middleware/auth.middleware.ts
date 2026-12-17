import { supabaseAdmin } from "../config/supabase";
import { AppError } from "../utils/app-error";
import { asyncHandler } from "../utils/async-handler";

export type Role = "owner" | "cashier" | "customer";

export interface AuthUser {
    id: string;
    email: string;
    full_name: string;
    role: Role;
}

declare global {
    namespace Express {
        interface Request {
            user?: AuthUser;
            accessToken?: string;
        }
    }
}

// Memverifikasi JWT Supabase, lalu mengambil role dari tabel profiles (database),
// BUKAN dari frontend / body request.
export const authenticate = asyncHandler(async (req, _res, next) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
        throw new AppError(401, "Token tidak ditemukan. Silakan login.");
    }

    const token = header.slice(7).trim();
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data.user) {
        throw new AppError(401, "Token tidak valid atau sudah kedaluwarsa.");
    }

    const bannedUntil = (data.user as { banned_until?: string | null }).banned_until;
    if (bannedUntil && Date.parse(bannedUntil) > Date.now()) {
        throw new AppError(403, "Akun Anda sedang dinonaktifkan oleh Owner.");
    }

    const { data: profile, error: profileError } = await supabaseAdmin
        .from("profiles")
        .select("id, email, full_name, role")
        .eq("id", data.user.id)
        .single();

    if (profileError || !profile) {
        throw new AppError(403, "Profil pengguna tidak ditemukan.");
    }

    req.user = profile as AuthUser;
    req.accessToken = token;
    next();
});