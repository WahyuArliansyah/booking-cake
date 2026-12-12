import { Router } from "express";
import {
  acceptCustomQuotation,
  cancelMyOrder,
  createCustomCakeOrder,
  createStandardOrder,
  getOrderDetail,
  listMyOrders,
  releaseExpiredOrders,
  uploadCustomReference,
} from "../controllers/order.controller";
import {
  getOperationalSummary,
  listManageOrders,
  updateOrderStatus,
} from "../controllers/orderStaff.controller";
import { authenticate } from "../middleware/auth.middleware";
import { customerOnly, staffOnly } from "../middleware/role.middleware";
import { uploadProductImageMiddleware } from "../middleware/upload.middleware";

const router = Router();

// Khusus Customer: buat & kelola pemesanan miliknya sendiri
router.get("/my", authenticate, customerOnly, listMyOrders);
router.post("/", authenticate, customerOnly, createStandardOrder);
router.post(
  "/custom-reference",
  authenticate,
  customerOnly,
  uploadProductImageMiddleware,
  uploadCustomReference
);
router.post("/custom", authenticate, customerOnly, createCustomCakeOrder);
router.post(
  "/custom/:customRequestId/accept",
  authenticate,
  customerOnly,
  acceptCustomQuotation
);
router.post("/:id/cancel", authenticate, customerOnly, cancelMyOrder);

// Khusus Staff (Cashier & Owner): ringkasan, daftar pesanan masuk, update status & lepas kedaluwarsa
router.get("/manage/summary", authenticate, staffOnly, getOperationalSummary);
router.get("/manage", authenticate, staffOnly, listManageOrders);
router.patch("/:id/status", authenticate, staffOnly, updateOrderStatus);
router.post("/release-expired", authenticate, staffOnly, releaseExpiredOrders);

// Customer (milik sendiri) atau Staff/Owner: detail & ringkasan pesanan
router.get("/:id", authenticate, getOrderDetail);

export default router;
