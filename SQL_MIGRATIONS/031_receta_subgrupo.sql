-- ============================================================================
-- MIGRATION 031: subgrupo de recetas (agrupar dentro de una categoría en Ventas)
--   Ej: dentro de la categoría "Facturas", las individuales llevan
--   subgrupo = 'Facturas individuales' → en Ventas se despliegan en un
--   mini-panel con cantidades, sin crear otra categoría.
-- ============================================================================

alter table public.recetas add column if not exists subgrupo text;
