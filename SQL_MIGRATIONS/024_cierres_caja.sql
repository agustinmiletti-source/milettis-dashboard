-- ============================================================================
-- MIGRATION 024: Cierre de caja diario (apertura con fondo + arqueo al cerrar)
-- ============================================================================

create table if not exists public.cierres_caja (
  id bigserial primary key,
  negocio_id bigint references public.negocios(id) on delete cascade,
  fecha date not null,
  fondo_inicial numeric(14,2) not null default 0,
  retiros numeric(14,2) not null default 0,
  ventas_efectivo numeric(14,2) not null default 0,
  total_ventas numeric(14,2) not null default 0,
  efectivo_esperado numeric(14,2) not null default 0,
  efectivo_contado numeric(14,2),
  diferencia numeric(14,2),
  notas text,
  estado text not null default 'abierto' check (estado in ('abierto', 'cerrado')),
  abierto_at timestamptz not null default now(),
  cerrado_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cierres_caja_negocio on public.cierres_caja (negocio_id, fecha desc);
create index if not exists idx_cierres_caja_estado on public.cierres_caja (negocio_id, estado);

create or replace function public.set_cierres_caja_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_cierres_caja_updated_at on public.cierres_caja;
create trigger trg_cierres_caja_updated_at
  before update on public.cierres_caja
  for each row execute function public.set_cierres_caja_updated_at();

alter table public.cierres_caja enable row level security;

drop policy if exists rls_cierres_caja_select on public.cierres_caja;
drop policy if exists rls_cierres_caja_insert on public.cierres_caja;
drop policy if exists rls_cierres_caja_update on public.cierres_caja;
drop policy if exists rls_cierres_caja_delete on public.cierres_caja;

create policy rls_cierres_caja_select on public.cierres_caja
  for select using (public.can_read_negocio(negocio_id));
create policy rls_cierres_caja_insert on public.cierres_caja
  for insert with check (public.can_write_negocio(negocio_id));
create policy rls_cierres_caja_update on public.cierres_caja
  for update using (public.can_write_negocio(negocio_id)) with check (public.can_write_negocio(negocio_id));
create policy rls_cierres_caja_delete on public.cierres_caja
  for delete using (public.can_write_negocio(negocio_id));
