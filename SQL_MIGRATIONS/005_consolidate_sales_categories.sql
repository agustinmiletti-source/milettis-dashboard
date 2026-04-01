-- Migration: Consolidate sales categories
-- Rename "Ventas Directas" to "Ventas en el Local" for consistency
-- This ensures all direct sales go to a single category

-- Update any existing "Ventas Directas" entries to "Ventas en el Local"
UPDATE ingresos_categorias
SET nombre = 'Ventas en el Local'
WHERE nombre = 'Ventas Directas';

-- Consolidate ingresos_mensuales entries if duplicates exist
-- This handles cases where both categories had entries
WITH consolidate AS (
  SELECT
    im1.id as keep_id,
    im2.id as remove_id,
    im1.monto + COALESCE(im2.monto, 0) as total_monto
  FROM ingresos_mensuales im1
  JOIN ingresos_categorias ic1 ON im1.ingreso_categoria_id = ic1.id
  LEFT JOIN ingresos_mensuales im2 ON
    im2.mes = im1.mes
    AND im2.negocio_id = im1.negocio_id
    AND im2.ingreso_categoria_id != im1.ingreso_categoria_id
  LEFT JOIN ingresos_categorias ic2 ON im2.ingreso_categoria_id = ic2.id
  WHERE ic1.nombre = 'Ventas en el Local'
    AND ic2.nombre IS NOT NULL
)
UPDATE ingresos_mensuales
SET monto = consolidate.total_monto
FROM consolidate
WHERE ingresos_mensuales.id = consolidate.keep_id;

-- Delete any remaining duplicate entries from old "Ventas Directas" if it still exists
DELETE FROM ingresos_mensuales
WHERE ingreso_categoria_id IN (
  SELECT id FROM ingresos_categorias WHERE nombre = 'Ventas Directas'
);

-- Drop the "Ventas Directas" category if it still exists as a separate entry
DELETE FROM ingresos_categorias WHERE nombre = 'Ventas Directas';
