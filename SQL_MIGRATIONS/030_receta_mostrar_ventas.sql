-- ============================================================================
-- MIGRATION 030: marcar recetas que NO se venden (masas / bases)
--   Las recetas con mostrar_en_ventas = false no aparecen en el selector de
--   Ventas ni Mesas, pero siguen sirviendo para costear (masas, sub-recetas).
-- ============================================================================

alter table public.recetas add column if not exists mostrar_en_ventas boolean not null default true;
