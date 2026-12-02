import { Router } from "express";
import {
  createSlot,
  listAvailableSlots,
  listManageSlots,
  updateSlot,
} from "../controllers/productionSlot.controller";
import { authenticate } from "../middleware/auth.middleware";
import { ownerOnly } from "../middleware/role.middleware";

const router = Router();

// Khusus Owner: lihat semua slot, tambah slot baru, dan ubah kapasitas/status
router.get("/manage", authenticate, ownerOnly, listManageSlots);
router.post("/", authenticate, ownerOnly, createSlot);
router.patch("/:id", authenticate, ownerOnly, updateSlot);

// Publik: daftar slot produksi yang tersedia untuk pemesanan Customer
router.get("/", listAvailableSlots);

export default router;
