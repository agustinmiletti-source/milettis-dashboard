-- ==========================================
-- MIGRACIONES PARA VENTAS ONLINE
-- ==========================================
-- Ejecuta este archivo completo en Supabase SQL Editor
-- Copia todo el contenido y pégalo en:
-- https://app.supabase.com → SQL Editor → New query
-- ==========================================

-- ==========================================
-- MIGRATION 013: Agregar campo 'canal' a tabla ventas
-- ==========================================
-- Allows differentiation between sales in local vs online/delivery
-- Date: April 16, 2026

-- Add 'canal' column with default value 'local'
ALTER TABLE ventas
ADD COLUMN canal VARCHAR(20) DEFAULT 'local';

-- Add constraint for valid values
ALTER TABLE ventas
ADD CONSTRAINT ventas_canal_check
CHECK (canal IN ('local', 'online', 'delivery'));

-- Create index for fast queries by channel
CREATE INDEX idx_ventas_canal
ON ventas(negocio_id, canal, fecha_venta);

-- Create composite index for frequent filters
CREATE INDEX idx_ventas_canal_metodo_pago
ON ventas(negocio_id, canal, metodo_pago, fecha_venta);

-- Add comments for documentation
COMMENT ON COLUMN ventas.canal IS 'Channel of sale: local (counter), online (delivery/online orders), delivery (deliveries/reservations)';

-- ==========================================
-- MIGRATION 014: Add 'Ventas Online' category to ingresos
-- ==========================================
-- To register income from online sales with cash
-- Date: April 15, 2026

-- Add 'Ventas Online' category for existing users who don't have it
INSERT INTO ingresos_categorias (nombre, emoji, orden, negocio_id)
SELECT 'Ventas Online', '🛒', 2, negocio_id
FROM negocios
WHERE negocio_id NOT IN (
  SELECT DISTINCT negocio_id
  FROM ingresos_categorias
  WHERE nombre = 'Ventas Online'
)
ON CONFLICT DO NOTHING;

-- ==========================================
-- VERIFICATION QUERIES (Run these separately to verify)
-- ==========================================

-- 1. Verify 'canal' field exists
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'ventas' AND column_name = 'canal';

-- 2. Verify indices were created
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'ventas' AND indexname LIKE 'idx_ventas_canal%';

-- 3. Verify 'Ventas Online' category
SELECT id, nombre, emoji, orden, negocio_id
FROM ingresos_categorias
WHERE nombre = 'Ventas Online'
LIMIT 10;

-- 4. Count how many 'Ventas Online' categories were created
SELECT COUNT(*) as total_created
FROM ingresos_categorias
WHERE nombre = 'Ventas Online';

-- ==========================================
-- SUCCESS!
-- If all queries above run without errors, migrations are complete
-- ==========================================
