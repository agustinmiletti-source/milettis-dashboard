-- ==========================================
-- MIGRATION 015: Registra ventas locales existentes a ingresos_mensuales
-- ==========================================
-- Problema: Las ventas locales antiguas no tienen entradas en ingresos_mensuales,
-- por lo que el dashboard muestra totales incompletos
--
-- Solución: Para cada mes y negocio, calcular el total de ventas locales y
-- registrarlo en ingresos_mensuales (sin duplicar si ya existe)

-- 1. Crear tabla temporal para agrupar ventas por mes
WITH ventas_agrupadas AS (
  SELECT
    v.negocio_id,
    to_char(v.fecha_venta::date, 'YYYY-MM') as mes,
    SUM(v.monto_total) as total_monto
  FROM ventas v
  WHERE (v.canal = 'local' OR v.canal IS NULL)
  GROUP BY v.negocio_id, to_char(v.fecha_venta::date, 'YYYY-MM')
),

-- 2. Obtener el ID de la categoría "Ventas en Local" para cada negocio
categorias AS (
  SELECT
    ic.negocio_id,
    ic.id as categoria_id
  FROM ingresos_categorias ic
  WHERE ic.nombre = 'Ventas en Local'
)

-- 3. Insertar o actualizar ingresos_mensuales
INSERT INTO ingresos_mensuales (negocio_id, mes, ingreso_categoria_id, monto, created_at, updated_at)
SELECT
  va.negocio_id,
  va.mes,
  cat.categoria_id,
  va.total_monto,
  NOW(),
  NOW()
FROM ventas_agrupadas va
JOIN categorias cat ON va.negocio_id = cat.negocio_id
ON CONFLICT (negocio_id, mes, ingreso_categoria_id)
DO UPDATE SET
  monto = EXCLUDED.monto,
  updated_at = NOW();
