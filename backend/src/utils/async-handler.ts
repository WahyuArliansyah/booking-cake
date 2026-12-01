import { NextFunction, Request, RequestHandler, Response } from "express";

// Membungkus handler async agar error otomatis diteruskan ke error middleware
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };