-- ============================================================================
-- MIGRATION 028: Avisos de reposición (puente KDS -> OpsBite)
--   La cocina (KDS, rol kitchen) marca un ingrediente como "poco" o "agotado".
--   OpsBite (usuario logueado) lo ve en la Lista de compras y lo resuelve.
--   Requiere la función public.kds_role() (creada por el schema del KDS).
-- ============================================================================

create extension if not exists pgcrypto;

create table if not exists public.reposicion_avisos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,                 -- qué falta (nombre del ingrediente)
  proveedor text,                       -- proveedor si el KDS lo conoce
  nivel text not null default 'poco' check (nivel in ('poco', 'agotado')),
  nota text,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'comprado')),
  origen text not null default 'kds',
  ingrediente_id uuid,                  -- ref opcional al ingrediente del KDS
  created_at timestamptz not null default now(),
  resuelto_at timestamptz
);

create index if not exists idx_reposicion_pendientes
  on public.reposicion_avisos (estado, created_at desc);

alter table public.reposicion_avisos enable row level security;

-- Cocina (kds_role='kitchen'): acceso completo a los avisos (crear/ver/nivel/cancelar).
drop policy if exists repo_kds_all on public.reposicion_avisos;
create policy repo_kds_all on public.reposicion_avisos
  for all using (public.kds_role() = 'kitchen') with check (public.kds_role() = 'kitchen');

-- OpsBite (usuario logueado): ver y resolver (marcar comprado).
drop policy if exists repo_ops_select on public.reposicion_avisos;
create policy repo_ops_select on public.reposicion_avisos
  for select using (auth.uid() is not null);

drop policy if exists repo_ops_update on public.reposicion_avisos;
create policy repo_ops_update on public.reposicion_avisos
  for update using (auth.uid() is not null) with check (auth.uid() is not null);

grant select, insert, update, delete on public.reposicion_avisos to authenticated;
