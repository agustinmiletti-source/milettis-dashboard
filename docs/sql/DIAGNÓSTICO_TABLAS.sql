-- ==========================================
-- DIAGNÓSTICO: Verificar qué tablas existen
-- ==========================================

-- 1. ¿Qué tablas existen en el schema public?
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

-- 2. Específicamente: ¿Existe perfiles?
SELECT EXISTS (
  SELECT 1 FROM information_schema.tables
  WHERE table_schema = 'public' AND table_name = 'perfiles'
) as perfiles_exists;

-- 3. ¿Existe user_negocio?
SELECT EXISTS (
  SELECT 1 FROM information_schema.tables
  WHERE table_schema = 'public' AND table_name = 'user_negocio'
) as user_negocio_exists;

-- 4. ¿Existe user_roles?
SELECT EXISTS (
  SELECT 1 FROM information_schema.tables
  WHERE table_schema = 'public' AND table_name = 'user_roles'
) as user_roles_exists;

-- 5. ¿Cuántos negocios hay?
SELECT COUNT(*) as total_negocios FROM negocios;

-- 6. ¿Cuál es el negocio más reciente?
SELECT id, nombre, created_at
FROM negocios
ORDER BY created_at DESC
LIMIT 1;

-- 7. ¿Hay datos en la tabla ventas?
SELECT COUNT(*) as total_ventas FROM ventas;

-- 8. ¿Hay datos en recetas?
SELECT COUNT(*) as total_recetas FROM recetas;

-- 9. Ver estructura de tabla negocios
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'negocios'
ORDER BY ordinal_position;

-- 10. Ver tu user_id actual
SELECT auth.uid() as user_id;
