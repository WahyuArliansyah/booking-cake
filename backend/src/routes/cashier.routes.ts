import { Router } from "express";
import {
  createCashier,
  listCashiers,
  toggleCashierStatus,
  updateCashier,
} from "../controllers/cashier.controller";
import { authenticate } from "../middleware/auth.middleware";
import { ownerOnly } from "../middleware/role.middleware";

const router = Router();

// Seluruh endpoint manajemen akun Cashier hanya boleh diakses oleh Owner (PRD §4.2 & §4.3)
router.use(authenticate, ownerOnly);

router.get("/", listCashiers);
router.post("/", createCashier);
router.patch("/:id", updateCashier);
router.patch("/:id/status", toggleCashierStatus);

export default router;
