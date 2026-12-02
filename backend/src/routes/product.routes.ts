import { Router } from "express";
import {
  createProduct,
  createVariant,
  deleteProductImage,
  getActiveProductById,
  listActiveProducts,
  listManageProducts,
  setPrimaryProductImage,
  updateProduct,
  updateVariant,
  uploadProductImage,
} from "../controllers/product.controller";
import { authenticate } from "../middleware/auth.middleware";
import { ownerOnly } from "../middleware/role.middleware";
import { uploadProductImageMiddleware } from "../middleware/upload.middleware";

const router = Router();

// Khusus Owner: manajemen produk, varian, stok, dan foto
// Catatan: "/manage" diletakkan di atas "/:id" agar tidak terbaca sebagai parameter ID.
router.get("/manage", authenticate, ownerOnly, listManageProducts);
router.post("/", authenticate, ownerOnly, createProduct);
router.patch("/:id", authenticate, ownerOnly, updateProduct);

router.post("/:id/variants", authenticate, ownerOnly, createVariant);
router.patch("/:id/variants/:variantId", authenticate, ownerOnly, updateVariant);

router.post(
  "/:id/images",
  authenticate,
  ownerOnly,
  uploadProductImageMiddleware,
  uploadProductImage
);
router.patch(
  "/:id/images/:imageId/primary",
  authenticate,
  ownerOnly,
  setPrimaryProductImage
);
router.delete("/:id/images/:imageId", authenticate, ownerOnly, deleteProductImage);

// Publik: katalog dan detail produk aktif
router.get("/", listActiveProducts);
router.get("/:id", getActiveProductById);

export default router;
