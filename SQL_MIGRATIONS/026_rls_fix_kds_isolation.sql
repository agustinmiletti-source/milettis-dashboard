-- ============================================================
-- 026 — Cerrar fuga de RLS detectada por la verificación del KDS
-- ============================================================
-- La app de cocina (KDS) corre con rol `authenticated` + claim kds_role='kitchen'
-- y SIN auth.uid(). La verificación de aislamiento encontró 2 tablas con RLS
-- apagada que la cocina podía leer:
--   * perfiles          → tabla legacy (sin uso en el código OpsBite), tenía PII.
--   * receta_categorias → usada por OpsBite vía sesión de usuario (authenticated).
-- Este script cierra ambas SIN romper OpsBite (service_role y usuarios reales
-- siguen accediendo; solo se bloquea el token de cocina / anónimo).
-- ============================================================

-- --- perfiles: deny-all. OpsBite no la consulta desde el código.
--     RLS on + sin policy = solo service_role (server) accede. La cocina queda afuera.
ALTER TABLE perfiles ENABLE ROW LEVEL SECURITY;

-- --- receta_categorias: RLS on + permitir usuarios reales de OpsBite, bloquear cocina.
--     El token de cocina no tiene auth.uid() → queda excluido.
ALTER TABLE receta_categorias ENABLE ROW LEVEL SECURITY;

CREATE POLICY opsbite_rw_receta_categorias ON receta_categorias
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- Nota: si algún endpoint público (sin sesión) de OpsBite necesitara leer estas
-- categorías, cambiar el USING por `public.kds_role() <> 'kitchen'` (deja pasar
-- anónimo, bloquea solo la cocina). Hoy se accede siempre con usuario logueado,
-- así que auth.uid() IS NOT NULL es lo correcto y más estricto.
