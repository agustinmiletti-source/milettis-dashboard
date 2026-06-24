-- ==========================================
-- DIAGNÓSTICO: Verificar diferencia entre ventas e ingresos
-- ==========================================

-- 1. Total de ventas locales en el mes actual
SELECT
  COUNT(*) as total_ventas_locales,
  SUM(monto_total) as monto_total_ventas
FROM ventas
WHERE negocio_id = 1  -- Reemplaza con tu negocio_id
  AND (canal = 'local' OR canal IS NULL)
  AND fecha_venta >= to_char(CURRENT_DATE, 'YYYY-MM') || '-01';

-- 2. Total de ingresos registrados en el mes actual (categoría "Ventas en Local")
SELECT
  SUM(im.monto) as total_ingresos
FROM ingresos_mensuales im
JOIN ingresos_categorias ic ON im.ingreso_categoria_id = ic.id
WHERE im.negocio_id = 1  -- Reemplaza con tu negocio_id
  AND ic.nombre = 'Ventas en Local'
  AND im.mes = to_char(CURRENT_DATE, 'YYYY-MM');

-- 3. Comparación lado a lado
WITH ventas_mes AS (
  SELECT
    COUNT(*) as qty,
    SUM(monto_total) as monto
  FROM ventas
  WHERE negocio_id = 1  -- Reemplaza con tu negocio_id
    AND (canal = 'local' OR canal IS NULL)
    AND fecha_venta >= to_char(CURRENT_DATE, 'YYYY-MM') || '-01'
),
ingresos_mes AS (
  SELECT
    SUM(im.monto) as monto
  FROM ingresos_mensuales im
  JOIN ingresos_categorias ic ON im.ingreso_categoria_id = ic.id
  WHERE im.negocio_id = 1  -- Reemplaza con tu negocio_id
    AND ic.nombre = 'Ventas en Local'
    AND im.mes = to_char(CURRENT_DATE, 'YYYY-MM')
)
SELECT
  COALESCE(v.qty, 0) as "# Ventas",
  COALESCE(v.monto, 0) as "Total Ventas",
  COALESCE(i.monto, 0) as "Total Ingresos",
  COALESCE(v.monto, 0) - COALESCE(i.monto, 0) as "Diferencia (debe ser 0)"
FROM ventas_mes v, ingresos_mes i;

-- 4. Ver últimas ventas para verificar que tienen monto_total
SELECT
  id, fecha_venta, monto_total, metodo_pago, canal
FROM ventas
WHERE negocio_id = 1  -- Reemplaza con tu negocio_id
  AND (canal = 'local' OR canal IS NULL)
ORDER BY fecha_venta DESC
LIMIT 10;
