-- ============================================================================
-- MIGRATION 022: Telegram linking support
-- ============================================================================
-- Adds explicit expiration for bot connection codes and a SECURITY DEFINER RPC
-- that lets the unauthenticated Telegram webhook redeem a valid pending code
-- without requiring service role access.
-- ============================================================================

ALTER TABLE public.bot_connections
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_bot_connections_expires_at
  ON public.bot_connections(expires_at);

CREATE OR REPLACE FUNCTION public.redeem_telegram_link_code(
  p_verification_code TEXT,
  p_provider_user_id TEXT,
  p_provider_chat_id TEXT
)
RETURNS TABLE (
  connection_id BIGINT,
  negocio_id BIGINT,
  user_id UUID,
  status TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_connection public.bot_connections%ROWTYPE;
BEGIN
  IF p_verification_code IS NULL OR btrim(p_verification_code) = '' THEN
    RAISE EXCEPTION 'verification_code_required';
  END IF;

  IF p_provider_chat_id IS NULL OR btrim(p_provider_chat_id) = '' THEN
    RAISE EXCEPTION 'provider_chat_id_required';
  END IF;

  SELECT *
  INTO v_connection
  FROM public.bot_connections bc
  WHERE upper(bc.verification_code) = upper(btrim(p_verification_code))
    AND bc.provider = 'telegram'
    AND bc.status = 'pending'
    AND bc.expires_at > NOW()
    AND EXISTS (
      SELECT 1
      FROM public.negocio_members nm
      WHERE nm.negocio_id = bc.negocio_id
        AND nm.user_id = bc.user_id
        AND nm.status = 'active'
    )
  ORDER BY bc.created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'invalid_or_expired_code';
  END IF;

  UPDATE public.bot_connections
  SET
    provider_user_id = p_provider_user_id,
    provider_chat_id = p_provider_chat_id,
    status = 'active',
    verified_at = NOW(),
    last_message_at = NOW(),
    verification_code = NULL,
    updated_at = NOW()
  WHERE id = v_connection.id
  RETURNING id, bot_connections.negocio_id, bot_connections.user_id, bot_connections.status
  INTO connection_id, negocio_id, user_id, status;

  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_telegram_link_code(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.redeem_telegram_link_code(TEXT, TEXT, TEXT) TO anon, authenticated;
