-- ==========================================
-- DIAGNÓSTICO: Pérdida de Datos
-- ==========================================
-- Ejecuta estas queries en Supabase para diagnosticar qué sucedió

-- 1. ¿Existen datos en la tabla ventas?
SELECT COUNT(*) as total_ventas FROM ventas;

-- 2. ¿Cuántos negocios hay?
SELECT COUNT(*) as total_negocios FROM negocios;

-- 3. ¿Qué datos hay en ventas (últimas 10 registros)?
SELECT id, negocio_id, fecha_venta, monto_total, canal, created_at
FROM ventas
ORDER BY created_at DESC
LIMIT 10;

-- 4. ¿Hay datos en ventas_pendientes (entregas)?
SELECT COUNT(*) as entregas FROM ventas_pendientes;

-- 5. ¿Cuántas recetas hay?
SELECT COUNT(*) as total_recetas FROM recetas;

-- 6. ¿Cuántos insumos hay?
SELECT COUNT(*) as total_insumos FROM insumos;

-- 7. ¿Qué negocios existen?
SELECT id, nombre FROM negocios;

-- 8. ¿El RLS está activo? (Ver si hay políticas)
SELECT schemaname, tablename, policyname
FROM pg_policies
WHERE tablename IN ('ventas', 'recetas', 'insumos')
LIMIT 5;

-- 9. ¿Hay datos eliminados recientemente? (Ver deleted_at)
SELECT COUNT(*) as ventas_soft_deleted
FROM ventas
WHERE deleted_at IS NOT NULL;

-- 10. ¿Quién es el usuario actual?
SELECT auth.uid() as user_id;

-- 11. ¿Cuál es el negocio_id del usuario actual?
SELECT negocio_id FROM perfiles
WHERE user_id = auth.uid();

-- 12. ¿Hay ingresos registrados?
SELECT COUNT(*) as total_ingresos FROM ingresos_mensuales;

-- 13. ¿Hay gastos registrados?
SELECT COUNT(*) as total_gastos FROM gastos_mensuales;

-- 14. Ver el esquema de la tabla ventas
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'ventas'
ORDER BY ordinal_position;

-- 15. Ver si hay triggers que puedan haber afectado
SELECT trigger_name, event_manipulation, event_object_table
FROM information_schema.triggers
WHERE event_object_table IN ('ventas', 'ventas_pendientes');
