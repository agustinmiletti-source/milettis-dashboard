-- ============================================================================
-- MIGRATION 032: clasificación fijo/variable de categorías de gastos
--   Para el "Administrador de Finanzas": el punto de equilibrio y el margen
--   de contribución necesitan separar gastos FIJOS (alquiler, sueldos,
--   servicios) de VARIABLES (materia prima, packaging, comisiones).
--   Se clasifica a nivel CATEGORÍA (no por gasto) para que sea simple de
--   mantener: marcás la categoría una vez y todos sus gastos heredan el tipo.
-- ============================================================================

alter table public.gastos_categorias
  add column if not exists tipo text not null default 'variable'
  check (tipo in ('fijo', 'variable'));
