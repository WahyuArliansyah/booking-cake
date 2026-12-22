-- ============================================================================
-- Booking Cake — Tabel Pengaturan Toko & Aturan Operasional (PRD §9.3 & §10.3)
-- Jalankan isi file ini sekali di Supabase SQL Editor agar fitur Pengaturan
-- Toko oleh Owner tersimpan permanen di database.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.store_settings (
  id TEXT PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  store_name VARCHAR(100) NOT NULL DEFAULT 'Booking Cake',
  store_tagline VARCHAR(150) NOT NULL DEFAULT 'Modern Luxury Patisserie',
  contact_phone VARCHAR(30),
  store_address TEXT,
  opening_hours VARCHAR(100) NOT NULL DEFAULT '09:00 - 20:00 WIB',
  reservation_expiry_minutes INTEGER NOT NULL DEFAULT 30 CHECK (reservation_expiry_minutes BETWEEN 5 AND 1440),
  min_preorder_days INTEGER NOT NULL DEFAULT 0 CHECK (min_preorder_days BETWEEN 0 AND 30),
  dp_refund_policy TEXT NOT NULL DEFAULT 'DP 50% tidak dikembalikan otomatis. Pembatalan atau pengembalian dana ditinjau oleh Owner/Kasir sesuai kondisi pesanan.',
  late_pickup_policy TEXT NOT NULL DEFAULT 'Pesanan disimpan maksimal 1x24 jam sesuai standar penyimpanan patisserie. Jika terlambat mengambil, harap konfirmasi ke toko.',
  simulation_bank_name VARCHAR(80) NOT NULL DEFAULT 'Bank BCA',
  simulation_account_number VARCHAR(60) NOT NULL DEFAULT '8810-0012-3456',
  simulation_account_holder VARCHAR(120) NOT NULL DEFAULT 'Booking Cake Patisserie (Simulasi)',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view store settings" ON public.store_settings;
CREATE POLICY "Public can view store settings"
  ON public.store_settings
  FOR SELECT
  USING (true);

INSERT INTO public.store_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;
