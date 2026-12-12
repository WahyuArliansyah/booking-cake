import "dotenv/config";  //membaca file .env dan memasukkan ke process.env
import { z } from "zod";  //validasi input data

// membuat aturan yang harus dipenuhi oleh environment variable (NODE_ENV)
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(5000),
  FRONTEND_URL: z.string().url().default("http://localhost:5173"),
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  SUPABASE_PRODUCT_BUCKET: z.string().min(1).default("product-images"),
  SUPABASE_CUSTOM_BUCKET: z.string().min(1).default("custom-references"),
  SUPABASE_AVATAR_BUCKET: z.string().min(1).default("avatars"),
  RESERVATION_EXPIRY_MINUTES: z.coerce.number().int().positive().default(30),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Konfigurasi .env tidak valid:");
  parsed.error.issues.forEach((i) => console.error(`  - ${i.path.join(".")}: ${i.message}`));
  process.exit(1);
}

export const env = parsed.data;