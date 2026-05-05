-- ============================================================================
-- MIGRATION 018: Normalize negocio_id columns to BIGINT
-- ============================================================================
-- Context:
--   public.negocios.id is BIGINT. These tables still had negocio_id as INTEGER
--   in the live schema and should match negocios.id before updating RLS.
--
-- Affected columns:
--   - ventas.negocio_id
--   - ventas_fudo.negocio_id
--   - receta_composiciones.negocio_id
--
-- This migration intentionally does not change RLS policies.
-- Existing policies that depend on these columns are dropped temporarily and
-- recreated with the same legacy owner_id logic after the type change.
-- ============================================================================

DO $$
DECLARE
  v_orphans integer;
BEGIN
  SELECT COUNT(*) INTO v_orphans
  FROM ventas v
  LEFT JOIN negocios n ON n.id = v.negocio_id
  WHERE n.id IS NULL;

  IF v_orphans > 0 THEN
    RAISE EXCEPTION 'Cannot normalize ventas.negocio_id: found % orphan rows without matching negocios.id', v_orphans;
  END IF;

  SELECT COUNT(*) INTO v_orphans
  FROM ventas_fudo vf
  LEFT JOIN negocios n ON n.id = vf.negocio_id
  WHERE n.id IS NULL;

  IF v_orphans > 0 THEN
    RAISE EXCEPTION 'Cannot normalize ventas_fudo.negocio_id: found % orphan rows without matching negocios.id', v_orphans;
  END IF;

  SELECT COUNT(*) INTO v_orphans
  FROM receta_composiciones rc
  LEFT JOIN negocios n ON n.id = rc.negocio_id
  WHERE n.id IS NULL;

  IF v_orphans > 0 THEN
    RAISE EXCEPTION 'Cannot normalize receta_composiciones.negocio_id: found % orphan rows without matching negocios.id', v_orphans;
  END IF;
END;
$$;

DROP POLICY IF EXISTS "Users can only see their own sales" ON ventas;
DROP POLICY IF EXISTS "Users can only see their own sales" ON ventas_fudo;
DROP POLICY IF EXISTS "Users can only see their own compositions" ON receta_composiciones;

ALTER TABLE ventas
  DROP CONSTRAINT IF EXISTS ventas_negocio_id_fkey;

ALTER TABLE ventas_fudo
  DROP CONSTRAINT IF EXISTS ventas_fudo_negocio_id_fkey;

ALTER TABLE receta_composiciones
  DROP CONSTRAINT IF EXISTS receta_composiciones_negocio_id_fkey;

ALTER TABLE ventas
  ALTER COLUMN negocio_id TYPE BIGINT USING negocio_id::BIGINT;

ALTER TABLE ventas_fudo
  ALTER COLUMN negocio_id TYPE BIGINT USING negocio_id::BIGINT;

ALTER TABLE receta_composiciones
  ALTER COLUMN negocio_id TYPE BIGINT USING negocio_id::BIGINT;

ALTER TABLE ventas
  ADD CONSTRAINT ventas_negocio_id_fkey
  FOREIGN KEY (negocio_id) REFERENCES negocios(id) ON DELETE CASCADE;

ALTER TABLE ventas_fudo
  ADD CONSTRAINT ventas_fudo_negocio_id_fkey
  FOREIGN KEY (negocio_id) REFERENCES negocios(id) ON DELETE CASCADE;

ALTER TABLE receta_composiciones
  ADD CONSTRAINT receta_composiciones_negocio_id_fkey
  FOREIGN KEY (negocio_id) REFERENCES negocios(id) ON DELETE CASCADE;

-- Recreate the existing legacy policies unchanged. Phase 2 will replace these
-- with negocio_members-based policies.
CREATE POLICY "Users can only see their own sales" ON ventas
  FOR ALL
  USING (
    negocio_id IN (
      SELECT ventas.negocio_id
      FROM negocios
      WHERE negocios.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    negocio_id IN (
      SELECT ventas.negocio_id
      FROM negocios
      WHERE negocios.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can only see their own sales" ON ventas_fudo
  FOR ALL
  USING (
    negocio_id IN (
      SELECT ventas_fudo.negocio_id
      FROM negocios
      WHERE negocios.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    negocio_id IN (
      SELECT ventas_fudo.negocio_id
      FROM negocios
      WHERE negocios.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can only see their own compositions" ON receta_composiciones
  FOR ALL
  USING (
    negocio_id IN (
      SELECT receta_composiciones.negocio_id
      FROM negocios
      WHERE negocios.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    negocio_id IN (
      SELECT receta_composiciones.negocio_id
      FROM negocios
      WHERE negocios.owner_id = auth.uid()
    )
  );

-- ============================================================================
-- POST-MIGRATION VERIFICATION QUERIES
-- ============================================================================
-- 1) Confirm relevant column types:
--
-- SELECT
--   table_name,
--   column_name,
--   data_type,
--   udt_name
-- FROM information_schema.columns
-- WHERE table_schema = 'public'
--   AND (
--     (table_name = 'negocios' AND column_name = 'id')
--     OR (table_name IN ('ventas', 'ventas_fudo', 'receta_composiciones') AND column_name = 'negocio_id')
--   )
-- ORDER BY table_name, column_name;
--
-- 2) Confirm foreign keys are active and point to negocios(id):
--
-- SELECT
--   tc.table_schema,
--   tc.table_name,
--   kcu.column_name,
--   tc.constraint_name,
--   ccu.table_schema AS foreign_table_schema,
--   ccu.table_name AS foreign_table_name,
--   ccu.column_name AS foreign_column_name,
--   rc.update_rule,
--   rc.delete_rule
-- FROM information_schema.table_constraints tc
-- JOIN information_schema.key_column_usage kcu
--   ON tc.constraint_schema = kcu.constraint_schema
--  AND tc.constraint_name = kcu.constraint_name
-- JOIN information_schema.constraint_column_usage ccu
--   ON ccu.constraint_schema = tc.constraint_schema
--  AND ccu.constraint_name = tc.constraint_name
-- JOIN information_schema.referential_constraints rc
--   ON rc.constraint_schema = tc.constraint_schema
--  AND rc.constraint_name = tc.constraint_name
-- WHERE tc.table_schema = 'public'
--   AND tc.constraint_type = 'FOREIGN KEY'
--   AND tc.table_name IN ('ventas', 'ventas_fudo', 'receta_composiciones')
--   AND kcu.column_name = 'negocio_id'
-- ORDER BY tc.table_name, tc.constraint_name;
--
-- ============================================================================
-- FIN MIGRATION 018
-- ============================================================================
