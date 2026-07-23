-- ============================================================================
-- MIGRATION 027: Importar gastos desde el resumen de Mercado Pago
--   - gasto_reglas: reglas aprendidas proveedor/destinatario -> tipo (o ignorar)
--   - gastos_mensuales.external_id: dedup por "ID de operación" de MP
-- ============================================================================

-- Reglas aprendidas: la primera vez clasificás un destinatario y se recuerda.
create table if not exists public.gasto_reglas (
  id bigserial primary key,
  negocio_id bigint references public.negocios(id) on delete cascade,
  patron text not null,               -- destinatario normalizado (lower/trim)
  tipo text,                          -- tipo de gasto a asignar (null si se ignora)
  ignorar boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_gasto_reglas_patron
  on public.gasto_reglas (negocio_id, patron);

alter table public.gasto_reglas enable row level security;

drop policy if exists rls_gasto_reglas_select on public.gasto_reglas;
drop policy if exists rls_gasto_reglas_insert on public.gasto_reglas;
drop policy if exists rls_gasto_reglas_update on public.gasto_reglas;
drop policy if exists rls_gasto_reglas_delete on public.gasto_reglas;
create policy rls_gasto_reglas_select on public.gasto_reglas
  for select using (public.can_read_negocio(negocio_id));
create policy rls_gasto_reglas_insert on public.gasto_reglas
  for insert with check (public.can_write_negocio(negocio_id));
create policy rls_gasto_reglas_update on public.gasto_reglas
  for update using (public.can_write_negocio(negocio_id)) with check (public.can_write_negocio(negocio_id));
create policy rls_gasto_reglas_delete on public.gasto_reglas
  for delete using (public.can_write_negocio(negocio_id));

-- Dedup: guardamos el ID de operación de MP para no cargar dos veces el mismo mes.
alter table public.gastos_mensuales add column if not exists external_id text;

create unique index if not exists idx_gastos_mensuales_external
  on public.gastos_mensuales (negocio_id, external_id)
  where external_id is not null;
