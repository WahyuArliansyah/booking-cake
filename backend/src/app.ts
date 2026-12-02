import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler, notFound } from "./middleware/error.middleware";
import { apiLimiter } from "./middleware/rateLimit.middleware";
import authRoutes from "./routes/auth.routes";
import categoryRoutes from "./routes/category.routes";
import productRoutes from "./routes/product.routes";
import productionSlotRoutes from "./routes/productionSlot.routes";

const app = express();

if (env.NODE_ENV === "production") app.set("trust proxy", 1); // di belakang proxy/hosting

app.use(helmet());
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use("/api", apiLimiter);

app.get("/api/health", (_req, res) => {
  res.json({ success: true, message: "Booking Cake API berjalan", time: new Date().toISOString() });
});

app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/production-slots", productionSlotRoutes);
// Modul berikutnya: /api/orders, /api/payments, ...

app.use(notFound);
app.use(errorHandler);

export default app;