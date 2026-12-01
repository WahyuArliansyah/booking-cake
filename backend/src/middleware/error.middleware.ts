import { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { env } from "../config/env";
import { AppError } from "../utils/app-error";

export const notFound: RequestHandler = (req, _res, next) => {
    next(new AppError(404, `Route ${req.method} ${req.originalUrl} tidak ditemukan`));
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof ZodError) {
        res.status(400).json({
            success: false,
            message: "Validasi gagal",
            errors: err.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
        });
        return;
    }

    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            success: false,
            message: err.message,
            ...(err.errors ? { errors: err.errors } : {}),
        });
        return;
    }

    if (err?.type === "entity.parse.failed") {
        res.status(400).json({ success: false, message: "Format JSON tidak valid" });
        return;
    }

    console.error(err);
    res.status(500).json({
        success: false,
        message: "Terjadi kesalahan pada server",
        ...(env.NODE_ENV === "development" ? { detail: err?.message } : {}),
    });
};