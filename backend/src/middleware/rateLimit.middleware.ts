import rateLimit from "express-rate-limit";
import { AppError } from "../utils/app-error";

const make = (windowMs: number, limit: number, message: string, skipSuccessfulRequests = false) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skipSuccessfulRequests,
    handler: (_req, _res, next) => next(new AppError(429, message)),
  });

// Umum: seluruh API
export const apiLimiter = make(15 * 60 * 1000, 300, "Terlalu banyak permintaan, coba lagi nanti.");

// Login: batasi percobaan gagal (percobaan sukses tidak dihitung)
export const loginLimiter = make(
  15 * 60 * 1000,
  10,
  "Terlalu banyak percobaan login. Coba lagi dalam 15 menit.",
  true
);

// Register & lupa password
export const sensitiveLimiter = make(
  60 * 60 * 1000,
  10,
  "Terlalu banyak permintaan. Coba lagi dalam 1 jam."
);