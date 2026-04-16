-- Migration 014: Agregar categoría 'Ventas Online' a ingresos
-- Para registrar ingresos de ventas online con efectivo
-- Fecha: 15 de abril de 2026

-- Agregar categoría 'Ventas Online' para usuarios existentes
-- que no tengan esta categoría
INSERT INTO ingresos_categorias (nombre, emoji, orden, negocio_id)
SELECT 'Ventas Online', '🛒', 2, negocio_id
FROM negocios
WHERE negocio_id NOT IN (
  SELECT DISTINCT negocio_id
  FROM ingresos_categorias
  WHERE nombre = 'Ventas Online'
)
ON CONFLICT DO NOTHING;

-- Comentario para documentación
COMMENT ON COLUMN ingresos_categorias.nombre IS 'Nombre de la categoría de ingreso (ej: Ventas en Local, Ventas Online, Delivery Apps)';
