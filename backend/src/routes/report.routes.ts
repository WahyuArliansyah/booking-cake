import { Router } from "express";
import { getSalesReport } from "../controllers/report.controller";
import { authenticate } from "../middleware/auth.middleware";
import { ownerOnly } from "../middleware/role.middleware";

const router = Router();

// Khusus Owner (PRD §4.2 & §4.3: Cashier tidak boleh mengakses laporan penjualan Owner)
router.use(authenticate, ownerOnly);

router.get("/sales", getSalesReport);

export default router;
