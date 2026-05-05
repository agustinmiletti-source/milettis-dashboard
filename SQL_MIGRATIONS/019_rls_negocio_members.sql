-- ============================================================================
-- MIGRATION 019: RLS based on negocio_members
-- ============================================================================
-- Replaces legacy owner_id-only policies with role-aware membership policies.
--
-- Role rules:
--   SELECT: owner, staff, consultant, analyst, admin
--   INSERT: owner, staff, consultant, admin
--   UPDATE: owner, staff, consultant, admin
--   DELETE: owner, consultant, admin
--
-- This migration intentionally does not change application UI or business logic.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.user_has_negocio_role(
  p_negocio_id bigint,
  p_roles text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.negocio_members nm
    WHERE nm.negocio_id = p_negocio_id
      AND nm.user_id = auth.uid()
      AND nm.status = 'active'
      AND nm.role = ANY(p_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.can_read_negocio(p_negocio_id bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.user_has_negocio_role(
    p_negocio_id,
    ARRAY['owner', 'staff', 'consultant', 'analyst', 'admin']
  );
$$;

CREATE OR REPLACE FUNCTION public.can_write_negocio(p_negocio_id bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.user_has_negocio_role(
    p_negocio_id,
    ARRAY['owner', 'staff', 'consultant', 'admin']
  );
$$;

CREATE OR REPLACE FUNCTION public.can_delete_negocio_data(p_negocio_id bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.user_has_negocio_role(
    p_negocio_id,
    ARRAY['owner', 'consultant', 'admin']
  );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_negocio_members(p_negocio_id bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.user_has_negocio_role(
    p_negocio_id,
    ARRAY['owner', 'consultant', 'admin']
  );
$$;

-- ---------------------------------------------------------------------------
-- Drop existing policies on tables covered by this migration.
-- ---------------------------------------------------------------------------

DO $$
DECLARE
  v_tables text[] := ARRAY[
    'negocios',
    'negocio_members',
    'categorias',
    'insumos',
    'mezclas',
    'mezcla_componentes',
    'recetas',
    'receta_ingredientes',
    'receta_composiciones',
    'precio_historial',
    'gastos_categorias',
    'gasto_subcategorias',
    'gastos_mensuales',
    'ingresos_categorias',
    'ingresos_mensuales',
    'inventario_movimientos',
    'consumo_diario',
    'ventas',
    'ventas_fudo',
    'ventas_pendientes',
    'mesas',
    'impresoras_config',
    'tickets_impresion'
  ];
  v_policy record;
BEGIN
  FOR v_policy IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = ANY(v_tables)
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      v_policy.policyname,
      v_policy.schemaname,
      v_policy.tablename
    );
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- negocios: accessible through active memberships. Creation remains closed to
-- normal clients; setup/seed uses SECURITY DEFINER.
-- ---------------------------------------------------------------------------

ALTER TABLE public.negocios ENABLE ROW LEVEL SECURITY;

CREATE POLICY rls_negocios_select
  ON public.negocios
  FOR SELECT
  USING (public.can_read_negocio(id));

CREATE POLICY rls_negocios_update
  ON public.negocios
  FOR UPDATE
  USING (public.user_has_negocio_role(id, ARRAY['owner', 'consultant', 'admin']))
  WITH CHECK (public.user_has_negocio_role(id, ARRAY['owner', 'consultant', 'admin']));

-- ---------------------------------------------------------------------------
-- negocio_members: users can read their own memberships. Owners, consultants
-- and admins can read memberships for negocios they manage. Inserts/updates are
-- intentionally closed for now; invitation/admin UI will define those later.
-- ---------------------------------------------------------------------------

ALTER TABLE public.negocio_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY rls_negocio_members_select
  ON public.negocio_members
  FOR SELECT
  USING (
    user_id = auth.uid()
    OR public.can_manage_negocio_members(negocio_id)
  );

-- ---------------------------------------------------------------------------
-- Tables with direct negocio_id.
-- ---------------------------------------------------------------------------

DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'categorias',
    'insumos',
    'mezclas',
    'mezcla_componentes',
    'recetas',
    'receta_ingredientes',
    'receta_composiciones',
    'precio_historial',
    'gastos_categorias',
    'gastos_mensuales',
    'ingresos_categorias',
    'ingresos_mensuales',
    'inventario_movimientos',
    'consumo_diario',
    'ventas',
    'ventas_fudo',
    'ventas_pendientes',
    'mesas',
    'impresoras_config',
    'tickets_impresion'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_tables
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT USING (public.can_read_negocio(negocio_id))',
      'rls_' || v_table || '_select',
      v_table
    );

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT WITH CHECK (public.can_write_negocio(negocio_id))',
      'rls_' || v_table || '_insert',
      v_table
    );

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE USING (public.can_write_negocio(negocio_id)) WITH CHECK (public.can_write_negocio(negocio_id))',
      'rls_' || v_table || '_update',
      v_table
    );

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE USING (public.can_delete_negocio_data(negocio_id))',
      'rls_' || v_table || '_delete',
      v_table
    );
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- gasto_subcategorias has no direct negocio_id. It inherits access through
-- gastos_categorias.gasto_categoria_id.
-- ---------------------------------------------------------------------------

ALTER TABLE public.gasto_subcategorias ENABLE ROW LEVEL SECURITY;

CREATE POLICY rls_gasto_subcategorias_select
  ON public.gasto_subcategorias
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.gastos_categorias gc
      WHERE gc.id = gasto_subcategorias.gasto_categoria_id
        AND public.can_read_negocio(gc.negocio_id)
    )
  );

CREATE POLICY rls_gasto_subcategorias_insert
  ON public.gasto_subcategorias
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.gastos_categorias gc
      WHERE gc.id = gasto_subcategorias.gasto_categoria_id
        AND public.can_write_negocio(gc.negocio_id)
    )
  );

CREATE POLICY rls_gasto_subcategorias_update
  ON public.gasto_subcategorias
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
      FROM public.gastos_categorias gc
      WHERE gc.id = gasto_subcategorias.gasto_categoria_id
        AND public.can_write_negocio(gc.negocio_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.gastos_categorias gc
      WHERE gc.id = gasto_subcategorias.gasto_categoria_id
        AND public.can_write_negocio(gc.negocio_id)
    )
  );

CREATE POLICY rls_gasto_subcategorias_delete
  ON public.gasto_subcategorias
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.gastos_categorias gc
      WHERE gc.id = gasto_subcategorias.gasto_categoria_id
        AND public.can_delete_negocio_data(gc.negocio_id)
    )
  );

-- ============================================================================
-- POST-MIGRATION VERIFICATION
-- ============================================================================
-- SELECT schemaname, tablename, policyname, cmd, qual, with_check
-- FROM pg_policies
-- WHERE schemaname = 'public'
--   AND tablename IN (
--     'negocios',
--     'negocio_members',
--     'ventas',
--     'ventas_fudo',
--     'receta_composiciones',
--     'gasto_subcategorias'
--   )
-- ORDER BY tablename, policyname;
--
-- SELECT public.can_read_negocio(<NEGOCIO_ID>);
-- SELECT public.can_write_negocio(<NEGOCIO_ID>);
-- SELECT public.can_delete_negocio_data(<NEGOCIO_ID>);
-- ============================================================================
-- FIN MIGRATION 019
-- ============================================================================
