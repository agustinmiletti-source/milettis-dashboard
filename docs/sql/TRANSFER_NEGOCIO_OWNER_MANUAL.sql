-- ============================================================================
-- MANUAL SCRIPT: Transfer operational owner of a negocio
-- ============================================================================
-- Replace these placeholders before running in Supabase SQL Editor:
--   CURRENT_ADMIN_USER_ID  -> your personal/admin auth.users.id UUID
--   LOCAL_OWNER_USER_ID    -> the new local owner auth.users.id UUID
--   NEGOCIO_ID             -> the negocios.id bigint to transfer
--
-- Optional:
--   Change v_admin_role from 'admin' to 'consultant' if you prefer.
--
-- This script is intentionally manual and should not be part of automatic
-- migrations/deploys.
-- ============================================================================

DO $$
DECLARE
  v_current_admin_user_id uuid := 'CURRENT_ADMIN_USER_ID';
  v_local_owner_user_id uuid := 'LOCAL_OWNER_USER_ID';
  v_negocio_id bigint := NEGOCIO_ID;
  v_admin_role text := 'admin';
BEGIN
  IF v_admin_role NOT IN ('admin', 'consultant') THEN
    RAISE EXCEPTION 'v_admin_role must be admin or consultant. Received: %', v_admin_role;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = v_current_admin_user_id
  ) THEN
    RAISE EXCEPTION 'CURRENT_ADMIN_USER_ID % does not exist in auth.users', v_current_admin_user_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = v_local_owner_user_id
  ) THEN
    RAISE EXCEPTION 'LOCAL_OWNER_USER_ID % does not exist in auth.users', v_local_owner_user_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.negocios n
    WHERE n.id = v_negocio_id
  ) THEN
    RAISE EXCEPTION 'NEGOCIO_ID % does not exist in public.negocios', v_negocio_id;
  END IF;

  UPDATE public.negocios
  SET owner_id = v_local_owner_user_id
  WHERE id = v_negocio_id;

  INSERT INTO public.negocio_members (negocio_id, user_id, role, status)
  VALUES (v_negocio_id, v_local_owner_user_id, 'owner', 'active')
  ON CONFLICT (negocio_id, user_id)
  DO UPDATE
  SET role = 'owner',
      status = 'active',
      updated_at = now();

  INSERT INTO public.negocio_members (negocio_id, user_id, role, status)
  VALUES (v_negocio_id, v_current_admin_user_id, v_admin_role, 'active')
  ON CONFLICT (negocio_id, user_id)
  DO UPDATE
  SET role = EXCLUDED.role,
      status = 'active',
      updated_at = now();

  RAISE NOTICE 'Transferred negocio % owner_id to %, kept % as %',
    v_negocio_id,
    v_local_owner_user_id,
    v_current_admin_user_id,
    v_admin_role;
END;
$$;

-- Verification query:
-- SELECT
--   n.id AS negocio_id,
--   n.nombre,
--   n.owner_id,
--   nm.user_id,
--   u.email,
--   nm.role,
--   nm.status,
--   nm.updated_at
-- FROM public.negocios n
-- JOIN public.negocio_members nm ON nm.negocio_id = n.id
-- LEFT JOIN auth.users u ON u.id = nm.user_id
-- WHERE n.id = NEGOCIO_ID
-- ORDER BY
--   CASE nm.role
--     WHEN 'owner' THEN 1
--     WHEN 'admin' THEN 2
--     WHEN 'consultant' THEN 3
--     ELSE 4
--   END,
--   u.email;

-- Revert template:
-- UPDATE public.negocios
-- SET owner_id = 'CURRENT_ADMIN_USER_ID'
-- WHERE id = NEGOCIO_ID;
--
-- INSERT INTO public.negocio_members (negocio_id, user_id, role, status)
-- VALUES (NEGOCIO_ID, 'CURRENT_ADMIN_USER_ID', 'owner', 'active')
-- ON CONFLICT (negocio_id, user_id)
-- DO UPDATE SET role = 'owner', status = 'active', updated_at = now();
--
-- UPDATE public.negocio_members
-- SET role = 'staff', updated_at = now()
-- WHERE negocio_id = NEGOCIO_ID
--   AND user_id = 'LOCAL_OWNER_USER_ID';
