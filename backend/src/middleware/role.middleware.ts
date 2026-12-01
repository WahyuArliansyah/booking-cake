import { RequestHandler } from "express";
import { AppError } from "../utils/app-error";
import { Role } from "./auth.middleware";

// Pakai SETELAH authenticate. Contoh: router.get("/x", authenticate, requireRole("owner"), handler)
export const requireRole =
    (...roles: Role[]): RequestHandler =>
        (req, _res, next) => {
            if (!req.user) return next(new AppError(401, "Silakan login terlebih dahulu."));
            if (!roles.includes(req.user.role)) {
                return next(new AppError(403, "Anda tidak memiliki akses ke fitur ini."));
            }
            next();
        };

// Shortcut sesuai PRD: Owner mencakup seluruh hak Cashier
export const staffOnly = requireRole("owner", "cashier");
export const ownerOnly = requireRole("owner");
export const customerOnly = requireRole("customer");