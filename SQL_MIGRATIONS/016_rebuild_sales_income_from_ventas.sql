-- ==========================================
-- MIGRATION 016: Reconstruir ingresos de ventas desde la tabla ventas
-- ==========================================
-- Problema:
-- Algunas ventas quedaron guardadas en "ventas" pero no sumaron en
-- "ingresos_mensuales", por lo que el dashboard muestra ingresos incompletos.
--
-- Solucion:
-- 1. Asegura que existan las categorias "Ventas en Local" y "Ventas Online".
-- 2. Borra solo los totales mensuales de esas dos categorias.
-- 3. Los recalcula desde todas las ventas registradas.
--
-- Importante:
-- Si cargaste ajustes manuales dentro de esas dos categorias, se reemplazan por
-- el total real calculado desde ventas. Otras categorias de ingresos no se tocan.

-- Asegurar categoria "Ventas en Local"
INSERT INTO ingresos_categorias (nombre, emoji, orden, negocio_id)
SELECT 'Ventas en Local', '🏪', 1, n.id
FROM negocios n
WHERE NOT EXISTS (
  SELECT 1
  FROM ingresos_categorias ic
  WHERE ic.negocio_id = n.id
    AND ic.nombre = 'Ventas en Local'
);

-- Asegurar categoria "Ventas Online"
INSERT INTO ingresos_categorias (nombre, emoji, orden, negocio_id)
SELECT 'Ventas Online', '🛒', 2, n.id
FROM negocios n
WHERE NOT EXISTS (
  SELECT 1
  FROM ingresos_categorias ic
  WHERE ic.negocio_id = n.id
    AND ic.nombre = 'Ventas Online'
);

-- Limpiar solo ingresos mensuales generados por ventas
DELETE FROM ingresos_mensuales im
USING ingresos_categorias ic
WHERE im.ingreso_categoria_id = ic.id
  AND im.negocio_id = ic.negocio_id
  AND ic.nombre IN ('Ventas en Local', 'Ventas Online');

-- Recalcular ingresos desde todas las ventas registradas
WITH ventas_agrupadas AS (
  SELECT
    v.negocio_id,
    to_char(v.fecha_venta::date, 'YYYY-MM') AS mes,
    CASE
      WHEN v.canal IN ('online', 'delivery') THEN 'Ventas Online'
      ELSE 'Ventas en Local'
    END AS categoria_nombre,
    SUM(COALESCE(v.monto_total, 0)) AS total_monto
  FROM ventas v
  WHERE v.fecha_venta IS NOT NULL
  GROUP BY
    v.negocio_id,
    to_char(v.fecha_venta::date, 'YYYY-MM'),
    CASE
      WHEN v.canal IN ('online', 'delivery') THEN 'Ventas Online'
      ELSE 'Ventas en Local'
    END
)
INSERT INTO ingresos_mensuales (negocio_id, mes, ingreso_categoria_id, monto, created_at, updated_at)
SELECT
  va.negocio_id,
  va.mes,
  ic.id,
  va.total_monto,
  NOW(),
  NOW()
FROM ventas_agrupadas va
JOIN ingresos_categorias ic
  ON ic.negocio_id = va.negocio_id
  AND ic.nombre = va.categoria_nombre
WHERE va.total_monto > 0;
