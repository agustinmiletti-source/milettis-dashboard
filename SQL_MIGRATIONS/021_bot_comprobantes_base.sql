-- ============================================================================
-- MIGRATION 021: Bot comprobantes base
-- ============================================================================
-- Creates the database base for external bot connections and received
-- comprobantes. This migration does not implement Telegram, OpenAI Vision,
-- confirmation endpoints, UI, gastos impact, or inventory impact.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- bot_connections
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.bot_connections (
  id BIGSERIAL PRIMARY KEY,
  provider TEXT NOT NULL DEFAULT 'telegram',
  provider_user_id TEXT,
  provider_chat_id TEXT,
  user_id UUID REFERENCES auth.users(id),
  negocio_id BIGINT REFERENCES public.negocios(id) ON DELETE CASCADE,
  role_at_connection TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  verification_code TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  last_message_at TIMESTAMPTZ,
  CONSTRAINT bot_connections_provider_check
    CHECK (provider IN ('telegram', 'whatsapp')),
  CONSTRAINT bot_connections_status_check
    CHECK (status IN ('active', 'pending', 'disabled'))
);

CREATE INDEX IF NOT EXISTS idx_bot_connections_negocio_id
  ON public.bot_connections(negocio_id);

CREATE INDEX IF NOT EXISTS idx_bot_connections_user_id
  ON public.bot_connections(user_id);

CREATE INDEX IF NOT EXISTS idx_bot_connections_provider_chat_id
  ON public.bot_connections(provider_chat_id);

CREATE INDEX IF NOT EXISTS idx_bot_connections_verification_code
  ON public.bot_connections(verification_code);

CREATE OR REPLACE FUNCTION public.set_bot_connections_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bot_connections_updated_at ON public.bot_connections;

CREATE TRIGGER trg_bot_connections_updated_at
  BEFORE UPDATE ON public.bot_connections
  FOR EACH ROW
  EXECUTE FUNCTION public.set_bot_connections_updated_at();

-- ---------------------------------------------------------------------------
-- comprobantes
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.comprobantes (
  id BIGSERIAL PRIMARY KEY,
  negocio_id BIGINT REFERENCES public.negocios(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id),
  bot_connection_id BIGINT REFERENCES public.bot_connections(id),
  provider TEXT NOT NULL DEFAULT 'telegram',
  provider_message_id TEXT,
  storage_path TEXT,
  file_url TEXT,
  file_hash TEXT,
  tipo TEXT,
  estado TEXT NOT NULL DEFAULT 'received',
  proveedor_nombre TEXT,
  proveedor_cuit TEXT,
  fecha_emision DATE,
  numero_comprobante TEXT,
  moneda TEXT DEFAULT 'ARS',
  subtotal NUMERIC,
  impuestos NUMERIC,
  total NUMERIC,
  categoria_sugerida TEXT,
  gasto_categoria_id BIGINT REFERENCES public.gastos_categorias(id),
  confianza_ocr NUMERIC,
  confianza_clasificacion NUMERIC,
  raw_openai_response JSONB,
  error_message TEXT,
  confirmed_by UUID REFERENCES auth.users(id),
  confirmed_at TIMESTAMPTZ,
  rejected_by UUID REFERENCES auth.users(id),
  rejected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT comprobantes_provider_check
    CHECK (provider IN ('telegram', 'whatsapp')),
  CONSTRAINT comprobantes_estado_check
    CHECK (estado IN (
      'received',
      'uploaded',
      'processing',
      'needs_review',
      'ready_to_confirm',
      'confirmed',
      'applied',
      'rejected',
      'failed',
      'duplicate'
    )),
  CONSTRAINT comprobantes_tipo_check
    CHECK (tipo IS NULL OR tipo IN ('ticket', 'factura', 'remito', 'desconocido')),
  CONSTRAINT comprobantes_categoria_sugerida_check
    CHECK (categoria_sugerida IS NULL OR categoria_sugerida IN (
      'mercaderia',
      'gasto_general',
      'inventario',
      'desconocido'
    )),
  CONSTRAINT comprobantes_confianza_ocr_check
    CHECK (confianza_ocr IS NULL OR (confianza_ocr >= 0 AND confianza_ocr <= 1)),
  CONSTRAINT comprobantes_confianza_clasificacion_check
    CHECK (confianza_clasificacion IS NULL OR (confianza_clasificacion >= 0 AND confianza_clasificacion <= 1))
);

CREATE INDEX IF NOT EXISTS idx_comprobantes_negocio_id
  ON public.comprobantes(negocio_id);

CREATE INDEX IF NOT EXISTS idx_comprobantes_user_id
  ON public.comprobantes(user_id);

CREATE INDEX IF NOT EXISTS idx_comprobantes_estado
  ON public.comprobantes(estado);

CREATE INDEX IF NOT EXISTS idx_comprobantes_fecha_emision
  ON public.comprobantes(fecha_emision);

CREATE INDEX IF NOT EXISTS idx_comprobantes_file_hash
  ON public.comprobantes(file_hash);

CREATE INDEX IF NOT EXISTS idx_comprobantes_created_at
  ON public.comprobantes(created_at);

CREATE INDEX IF NOT EXISTS idx_comprobantes_provider_message_id
  ON public.comprobantes(provider_message_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_comprobantes_id_negocio_id
  ON public.comprobantes(id, negocio_id);

CREATE OR REPLACE FUNCTION public.set_comprobantes_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_comprobantes_updated_at ON public.comprobantes;

CREATE TRIGGER trg_comprobantes_updated_at
  BEFORE UPDATE ON public.comprobantes
  FOR EACH ROW
  EXECUTE FUNCTION public.set_comprobantes_updated_at();

-- ---------------------------------------------------------------------------
-- comprobante_items
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.comprobante_items (
  id BIGSERIAL PRIMARY KEY,
  comprobante_id BIGINT REFERENCES public.comprobantes(id) ON DELETE CASCADE,
  negocio_id BIGINT REFERENCES public.negocios(id) ON DELETE CASCADE,
  descripcion TEXT,
  cantidad NUMERIC,
  unidad TEXT,
  precio_unitario NUMERIC,
  total NUMERIC,
  categoria_sugerida TEXT,
  insumo_id BIGINT REFERENCES public.insumos(id),
  confidence NUMERIC,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT comprobante_items_categoria_sugerida_check
    CHECK (categoria_sugerida IS NULL OR categoria_sugerida IN (
      'mercaderia',
      'gasto_general',
      'inventario',
      'desconocido'
    )),
  CONSTRAINT comprobante_items_confidence_check
    CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1))
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'comprobante_items_comprobante_negocio_fkey'
      AND conrelid = 'public.comprobante_items'::regclass
  ) THEN
    ALTER TABLE public.comprobante_items
      ADD CONSTRAINT comprobante_items_comprobante_negocio_fkey
      FOREIGN KEY (comprobante_id, negocio_id)
      REFERENCES public.comprobantes(id, negocio_id)
      ON DELETE CASCADE;
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_comprobante_items_comprobante_id
  ON public.comprobante_items(comprobante_id);

CREATE INDEX IF NOT EXISTS idx_comprobante_items_negocio_id
  ON public.comprobante_items(negocio_id);

CREATE INDEX IF NOT EXISTS idx_comprobante_items_insumo_id
  ON public.comprobante_items(insumo_id);

CREATE OR REPLACE FUNCTION public.set_comprobante_items_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_comprobante_items_updated_at ON public.comprobante_items;

CREATE TRIGGER trg_comprobante_items_updated_at
  BEFORE UPDATE ON public.comprobante_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_comprobante_items_updated_at();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

ALTER TABLE public.bot_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comprobantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comprobante_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_bot_connections_select ON public.bot_connections;
DROP POLICY IF EXISTS rls_bot_connections_insert ON public.bot_connections;
DROP POLICY IF EXISTS rls_bot_connections_update ON public.bot_connections;

CREATE POLICY rls_bot_connections_select
  ON public.bot_connections
  FOR SELECT
  USING (
    user_id = auth.uid()
    OR public.can_read_negocio(negocio_id)
  );

CREATE POLICY rls_bot_connections_insert
  ON public.bot_connections
  FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND public.can_write_negocio(negocio_id)
  );

CREATE POLICY rls_bot_connections_update
  ON public.bot_connections
  FOR UPDATE
  USING (
    user_id = auth.uid()
    OR public.can_write_negocio(negocio_id)
  )
  WITH CHECK (public.can_write_negocio(negocio_id));

DROP POLICY IF EXISTS rls_comprobantes_select ON public.comprobantes;
DROP POLICY IF EXISTS rls_comprobantes_insert ON public.comprobantes;
DROP POLICY IF EXISTS rls_comprobantes_update ON public.comprobantes;

CREATE POLICY rls_comprobantes_select
  ON public.comprobantes
  FOR SELECT
  USING (public.can_read_negocio(negocio_id));

CREATE POLICY rls_comprobantes_insert
  ON public.comprobantes
  FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND public.can_write_negocio(negocio_id)
  );

CREATE POLICY rls_comprobantes_update
  ON public.comprobantes
  FOR UPDATE
  USING (public.can_write_negocio(negocio_id))
  WITH CHECK (public.can_write_negocio(negocio_id));

DROP POLICY IF EXISTS rls_comprobante_items_select ON public.comprobante_items;
DROP POLICY IF EXISTS rls_comprobante_items_insert ON public.comprobante_items;
DROP POLICY IF EXISTS rls_comprobante_items_update ON public.comprobante_items;

CREATE POLICY rls_comprobante_items_select
  ON public.comprobante_items
  FOR SELECT
  USING (public.can_read_negocio(negocio_id));

CREATE POLICY rls_comprobante_items_insert
  ON public.comprobante_items
  FOR INSERT
  WITH CHECK (
    public.can_write_negocio(negocio_id)
    AND EXISTS (
      SELECT 1
      FROM public.comprobantes c
      WHERE c.id = comprobante_id
        AND c.negocio_id = comprobante_items.negocio_id
    )
  );

CREATE POLICY rls_comprobante_items_update
  ON public.comprobante_items
  FOR UPDATE
  USING (public.can_write_negocio(negocio_id))
  WITH CHECK (
    public.can_write_negocio(negocio_id)
    AND EXISTS (
      SELECT 1
      FROM public.comprobantes c
      WHERE c.id = comprobante_id
        AND c.negocio_id = comprobante_items.negocio_id
    )
  );

-- ---------------------------------------------------------------------------
-- Private Storage bucket
-- ---------------------------------------------------------------------------
-- Supabase Storage buckets can be managed from SQL in most hosted projects.
-- If this block fails because storage schema permissions are restricted, create
-- the private bucket manually from Supabase Dashboard:
--   Storage -> New bucket -> name: comprobantes -> Public bucket: off.
--
-- Suggested object path:
--   comprobantes/{negocio_id}/{yyyy-mm}/{comprobante_id}.jpg
-- ---------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public)
VALUES ('comprobantes', 'comprobantes', false)
ON CONFLICT (id) DO UPDATE
SET public = false;
