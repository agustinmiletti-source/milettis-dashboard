-- ============================================================================
-- MIGRATION 029: Equivalencia de productos (para reportes en unidades reales)
--   Ej: "Facturas surtidas" equivale_a = 6, producto_base = 'Factura'.
--   Reportes puede mostrar unidades individuales = vendidas x equivale_a.
-- ============================================================================

alter table public.recetas add column if not exists equivale_a integer not null default 1;
alter table public.recetas add column if not exists producto_base text;
