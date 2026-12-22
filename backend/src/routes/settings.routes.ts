import { Router } from "express";
import {
  getManageSettings,
  getPublicSettings,
  updateSettings,
} from "../controllers/settings.controller";
import { authenticate } from "../middleware/auth.middleware";
import { ownerOnly } from "../middleware/role.middleware";

const router = Router();

// Publik: info toko & aturan reservasi/pengambilan untuk Customer
router.get("/public", getPublicSettings);

// Khusus Owner (PRD §4.2 & §4.3: Kasir tidak boleh mengubah konfigurasi sistem)
router.get("/", authenticate, ownerOnly, getManageSettings);
router.patch("/", authenticate, ownerOnly, updateSettings);

export default router;
