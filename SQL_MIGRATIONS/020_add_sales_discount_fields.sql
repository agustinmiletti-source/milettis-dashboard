-- Migration 020: Add discount fields to direct sales
-- Keeps ventas.monto_total as the final charged amount used by dashboard/finanzas.

ALTER TABLE ventas
  ADD COLUMN IF NOT EXISTS descuento_porcentaje NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS descuento_monto NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS monto_original NUMERIC;

UPDATE ventas
SET
  descuento_porcentaje = COALESCE(descuento_porcentaje, 0),
  descuento_monto = COALESCE(descuento_monto, 0),
  monto_original = COALESCE(monto_original, monto_total)
WHERE descuento_porcentaje IS NULL
   OR descuento_monto IS NULL
   OR monto_original IS NULL;

ALTER TABLE ventas
  DROP CONSTRAINT IF EXISTS ventas_descuento_porcentaje_check,
  ADD CONSTRAINT ventas_descuento_porcentaje_check
    CHECK (descuento_porcentaje >= 0 AND descuento_porcentaje <= 100);

ALTER TABLE ventas
  DROP CONSTRAINT IF EXISTS ventas_descuento_monto_check,
  ADD CONSTRAINT ventas_descuento_monto_check
    CHECK (descuento_monto >= 0);

ALTER TABLE ventas
  DROP CONSTRAINT IF EXISTS ventas_monto_original_check,
  ADD CONSTRAINT ventas_monto_original_check
    CHECK (monto_original IS NULL OR monto_original >= 0);

ALTER TABLE ventas
  DROP CONSTRAINT IF EXISTS monto_positivo,
  DROP CONSTRAINT IF EXISTS ventas_monto_total_check,
  ADD CONSTRAINT ventas_monto_total_check
    CHECK (monto_total >= 0);
