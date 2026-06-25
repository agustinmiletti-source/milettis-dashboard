-- ============================================================================
-- MIGRATION 025: fecha por gasto (para ver y agrupar gastos individuales)
-- ============================================================================

alter table public.gastos_mensuales add column if not exists fecha date;

-- Rellenar las entradas existentes con el primer día de su mes (YYYY-MM)
update public.gastos_mensuales
set fecha = to_date(mes || '-01', 'YYYY-MM-DD')
where fecha is null and mes is not null;

create index if not exists idx_gastos_mensuales_fecha
  on public.gastos_mensuales (negocio_id, fecha);
