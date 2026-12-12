import { Router } from "express";
import {
  confirmCashPayment,
  correctPaymentStatus,
  getOrderPaymentSummary,
  initiateDpPayment,
  initiateOrCollectFinalPayment,
  listManagePayments,
  simulatePaymentResult,
} from "../controllers/payment.controller";
import { authenticate } from "../middleware/auth.middleware";
import {
  customerOnly,
  ownerOnly,
  staffOnly,
} from "../middleware/role.middleware";

const router = Router();

// Khusus Staff (Cashier & Owner): daftar semua pembayaran untuk verifikasi & audit
router.get("/manage", authenticate, staffOnly, listManagePayments);

// Customer (pemilik) atau Staff/Owner: ringkasan pembayaran & instruksi 1 pesanan
router.get("/order/:orderId", authenticate, getOrderPaymentSummary);

// Khusus Customer: pilih metode DP 50% & jalankan simulasi pembayaran Bank/VA
router.post("/dp", authenticate, customerOnly, initiateDpPayment);
router.post("/:paymentId/simulate", authenticate, customerOnly, simulatePaymentResult);

// Customer atau Cashier/Owner: pelunasan sisa 50%
router.post("/final", authenticate, initiateOrCollectFinalPayment);

// Khusus Cashier & Owner: konfirmasi penerimaan uang tunai di toko
router.post("/:paymentId/confirm-cash", authenticate, staffOnly, confirmCashPayment);

// Khusus Owner: koreksi salah konfirmasi pembayaran dengan audit log (PRD §15 No. 16)
router.post("/:paymentId/correct", authenticate, ownerOnly, correctPaymentStatus);

export default router;
