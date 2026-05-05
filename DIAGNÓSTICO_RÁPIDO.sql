-- ==========================================
-- DIAGNÓSTICO RÁPIDO - Sin deleted_at
-- ==========================================

-- 1. ¿Cuál es tu user_id actual?
SELECT auth.uid() as user_id;

-- 2. ¿Tu perfil existe en la BD?
SELECT id, user_id, negocio_id, created_at
FROM perfiles
WHERE user_id = auth.uid();

-- 3. ¿Qué negocio_id tienes?
SELECT negocio_id FROM perfiles
WHERE user_id = auth.uid();

-- 4. ¿Cuántos negocios existen en total?
SELECT COUNT(*) as total_negocios FROM negocios;

-- 5. ¿Cuáles son los negocios?
SELECT id, nombre, created_at
FROM negocios
ORDER BY created_at DESC
LIMIT 20;

-- 6. ¿Hay ventas en la BD?
SELECT COUNT(*) as total_ventas FROM ventas;

-- 7. Últimas 5 ventas
SELECT id, negocio_id, monto_total, fecha_venta, created_at
FROM ventas
ORDER BY created_at DESC
LIMIT 5;

-- 8. ¿Hay recetas?
SELECT COUNT(*) as total_recetas FROM recetas;

-- 9. ¿Hay datos en insumos?
SELECT COUNT(*) as total_insumos FROM insumos;

-- 10. ¿Se ejecutó la seed_function recientemente?
SELECT COUNT(*) as negocios_creados
FROM negocios
WHERE created_at > NOW() - INTERVAL '24 hours';

-- 11. Ver último created_at de negocios (para ver si fue reseteo reciente)
SELECT id, nombre, created_at
FROM negocios
ORDER BY created_at DESC
LIMIT 1;

-- 12. ¿Cuántos usuarios hay en la tabla perfiles?
SELECT COUNT(*) FROM perfiles;

-- 13. Todos los perfiles (para ver si hay múltiples negocio_ids)
SELECT user_id, negocio_id, created_at
FROM perfiles
LIMIT 20;
