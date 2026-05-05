-- ============================================================================
-- MIGRATION 017: Multi-negocio memberships and roles
-- ============================================================================

CREATE TABLE IF NOT EXISTS negocio_members (
  id BIGSERIAL PRIMARY KEY,
  negocio_id BIGINT NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  CONSTRAINT negocio_members_role_check CHECK (
    role IN ('owner', 'staff', 'consultant', 'analyst', 'admin')
  ),
  CONSTRAINT negocio_members_status_check CHECK (
    status IN ('active', 'pending', 'disabled')
  ),
  CONSTRAINT negocio_members_unique_user_negocio UNIQUE (negocio_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_negocio_members_user_status
  ON negocio_members(user_id, status);

CREATE INDEX IF NOT EXISTS idx_negocio_members_negocio_status
  ON negocio_members(negocio_id, status);

CREATE INDEX IF NOT EXISTS idx_negocio_members_role
  ON negocio_members(role);

CREATE OR REPLACE FUNCTION set_negocio_members_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_negocio_members_updated_at ON negocio_members;

CREATE TRIGGER trg_negocio_members_updated_at
  BEFORE UPDATE ON negocio_members
  FOR EACH ROW
  EXECUTE FUNCTION set_negocio_members_updated_at();

-- Backfill existing owners. negocios.owner_id stays in place for compatibility.
INSERT INTO negocio_members (negocio_id, user_id, role, status)
SELECT n.id, n.owner_id, 'owner', 'active'
FROM negocios n
WHERE n.owner_id IS NOT NULL
ON CONFLICT (negocio_id, user_id) DO UPDATE
SET role = CASE
    WHEN negocio_members.role = 'owner' THEN negocio_members.role
    ELSE EXCLUDED.role
  END,
  status = 'active',
  updated_at = NOW();

ALTER TABLE negocio_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS negocio_members_select_own ON negocio_members;
CREATE POLICY negocio_members_select_own ON negocio_members
  FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS negocio_members_insert_owner_compat ON negocio_members;
CREATE POLICY negocio_members_insert_owner_compat ON negocio_members
  FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND role = 'owner'
    AND status = 'active'
    AND negocio_id IN (
      SELECT id FROM negocios WHERE owner_id = auth.uid()
    )
  );

-- ============================================================================
-- FIN MIGRATION 017
-- ============================================================================
