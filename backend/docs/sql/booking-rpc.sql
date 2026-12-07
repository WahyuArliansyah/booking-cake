-- =============================================================
-- RPC FUNCTIONS UNTUK TRANSAKSI BOOKING CAKE (PRD §9 & §17)
-- =============================================================
-- Jalankan SQL ini di Supabase SQL Editor agar reservasi stok
-- Ready Stock dan kapasitas Pre-order berjalan atomik (mengunci
-- baris data dengan FOR UPDATE sehingga tidak bentrok saat dua
-- customer memesan stok/slot terakhir secara bersamaan).
-- =============================================================

-- 1. Reservasi stok Ready Stock secara atomik (cegah stok negatif)
CREATE OR REPLACE FUNCTION public.reserve_variant_stock(
  p_variant_id UUID,
  p_qty INTEGER
)
RETURNS TABLE (
  variant_id UUID,
  remaining_stock INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_stock INTEGER;
BEGIN
  IF p_qty <= 0 THEN
    RAISE EXCEPTION 'Jumlah pesanan harus lebih dari 0';
  END IF;

  SELECT stock_quantity
  INTO v_stock
  FROM public.product_variants
  WHERE id = p_variant_id AND is_active = TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Varian produk tidak ditemukan atau tidak aktif';
  END IF;

  IF v_stock < p_qty THEN
    RAISE EXCEPTION 'Stok Ready Stock tidak mencukupi (tersisa %)', v_stock;
  END IF;

  UPDATE public.product_variants
  SET stock_quantity = stock_quantity - p_qty,
      updated_at = NOW()
  WHERE id = p_variant_id
  RETURNING id, stock_quantity INTO variant_id, remaining_stock;

  RETURN NEXT;
END;
$$;

-- 2. Kembalikan stok Ready Stock (rollback / pembatalan / kedaluwarsa)
CREATE OR REPLACE FUNCTION public.release_variant_stock(
  p_variant_id UUID,
  p_qty INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF p_qty <= 0 THEN
    RETURN;
  END IF;

  UPDATE public.product_variants
  SET stock_quantity = stock_quantity + p_qty,
      updated_at = NOW()
  WHERE id = p_variant_id;
END;
$$;

-- 3. Reservasi kapasitas slot produksi secara atomik
CREATE OR REPLACE FUNCTION public.reserve_production_slot(
  p_slot_id UUID,
  p_qty INTEGER
)
RETURNS TABLE (
  slot_id UUID,
  remaining_capacity INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_capacity INTEGER;
  v_reserved INTEGER;
  v_available BOOLEAN;
BEGIN
  IF p_qty <= 0 THEN
    RAISE EXCEPTION 'Jumlah pesanan harus lebih dari 0';
  END IF;

  SELECT capacity, reserved_capacity, is_available
  INTO v_capacity, v_reserved, v_available
  FROM public.production_slots
  WHERE id = p_slot_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Slot produksi tidak ditemukan';
  END IF;

  IF NOT v_available THEN
    RAISE EXCEPTION 'Slot produksi sedang ditutup';
  END IF;

  IF (v_reserved + p_qty) > v_capacity THEN
    RAISE EXCEPTION 'Kapasitas produksi pada slot ini tidak mencukupi (sisa %)', GREATEST(0, v_capacity - v_reserved);
  END IF;

  UPDATE public.production_slots
  SET reserved_capacity = reserved_capacity + p_qty
  WHERE id = p_slot_id
  RETURNING id, (capacity - reserved_capacity) INTO slot_id, remaining_capacity;

  RETURN NEXT;
END;
$$;

-- 4. Kembalikan kapasitas slot produksi (rollback / pembatalan / kedaluwarsa)
CREATE OR REPLACE FUNCTION public.release_production_slot(
  p_slot_id UUID,
  p_qty INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF p_qty <= 0 THEN
    RETURN;
  END IF;

  UPDATE public.production_slots
  SET reserved_capacity = GREATEST(0, reserved_capacity - p_qty)
  WHERE id = p_slot_id;
END;
$$;
