import { Router } from "express";
import {
    forgotPassword,
    getMe,
    login,
    logout,
    refresh,
    register,
    updateMe,
} from "../controllers/auth.controller";
import { authenticate } from "../middleware/auth.middleware";
import { loginLimiter, sensitiveLimiter } from "../middleware/rateLimit.middleware";

const router = Router();

// Publik
router.post("/register", sensitiveLimiter, register);
router.post("/login", loginLimiter, login);
router.post("/refresh", refresh);
router.post("/forgot-password", sensitiveLimiter, forgotPassword);

// Perlu login
router.post("/logout", authenticate, logout);
router.get("/me", authenticate, getMe);
router.patch("/me", authenticate, updateMe);

export default router;