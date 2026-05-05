-- ==========================================
-- FIX PARA MIGRATION 014
-- ==========================================
-- El error ocurre porque negocios.negocio_id no existe
-- La tabla negocios usa 'id' como clave primaria

-- PRIMERO: Verifica la estructura de las tablas
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'negocios'
ORDER BY ordinal_position;

-- SEGUNDA: Verifica estructura de ingresos_categorias
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'ingresos_categorias'
ORDER BY ordinal_position;

-- ==========================================
-- MIGRATION 014 - VERSIÓN CORREGIDA
-- ==========================================
-- Usa negocios.id en lugar de negocios.negocio_id

INSERT INTO ingresos_categorias (nombre, emoji, orden, negocio_id)
SELECT 'Ventas Online', '🛒', 2, id
FROM negocios
WHERE id NOT IN (
  SELECT DISTINCT negocio_id
  FROM ingresos_categorias
  WHERE nombre = 'Ventas Online'
)
ON CONFLICT DO NOTHING;

-- VERIFICAR que se creó correctamente
SELECT COUNT(*) as total_creadas FROM ingresos_categorias
WHERE nombre = 'Ventas Online';

-- VER las categorías creadas
SELECT id, nombre, emoji, orden, negocio_id
FROM ingresos_categorias
WHERE nombre = 'Ventas Online'
LIMIT 10;
