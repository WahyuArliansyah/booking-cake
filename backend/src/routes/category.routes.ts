import { Router } from "express";
import {
  createCategory,
  listActiveCategories,
  listManageCategories,
  updateCategory,
} from "../controllers/category.controller";
import { authenticate } from "../middleware/auth.middleware";
import { ownerOnly } from "../middleware/role.middleware";

const router = Router();

// Publik: daftar kategori aktif (untuk katalog customer)
router.get("/", listActiveCategories);

// Khusus Owner: manajemen kategori (lihat semua, tambah, edit/nonaktifkan)
router.get("/manage", authenticate, ownerOnly, listManageCategories);
router.post("/", authenticate, ownerOnly, createCategory);
router.patch("/:id", authenticate, ownerOnly, updateCategory);

export default router;
