import { createClient } from "@supabase/supabase-js";
import { env } from "./env";

const options = {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
};

// Client dengan Service Role: melewati RLS. HANYA dipakai di backend.
// Karena RLS dilewati, otorisasi WAJIB dicek manual di middleware/controller.
export const supabaseAdmin = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  options
);

// Client anon untuk alur auth (signUp, signIn, reset password).
// Dibuat baru per request supaya session satu user tidak bocor ke user lain.
export const createAuthClient = () =>
  createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, options);