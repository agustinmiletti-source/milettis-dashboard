-- Migration: Add Tickets Impresion table
-- Stores print history and ticket details

CREATE TABLE tickets_impresion (
  id BIGSERIAL PRIMARY KEY,
  negocio_id UUID NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,

  -- Reference to mesa or venta
  mesa_id BIGINT REFERENCES mesas(id) ON DELETE SET NULL,
  venta_id BIGINT, -- Future reference, if from mostrador venta

  -- Ticket content
  contenido_html TEXT NOT NULL,

  -- Printer used
  impresora_id BIGINT REFERENCES impresoras_config(id) ON DELETE SET NULL,

  -- Status
  estatus VARCHAR(20) DEFAULT 'enviado', -- 'enviado', 'impreso', 'error', 'pendiente'
  intentos INT DEFAULT 1,
  error_log TEXT,

  -- Metadata
  fecha_impresion TIMESTAMP DEFAULT NOW(),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_tickets_negocio_id ON tickets_impresion(negocio_id);
CREATE INDEX idx_tickets_mesa_id ON tickets_impresion(mesa_id);
CREATE INDEX idx_tickets_venta_id ON tickets_impresion(venta_id);
CREATE INDEX idx_tickets_fecha ON tickets_impresion(negocio_id, fecha_impresion);
CREATE INDEX idx_tickets_estatus ON tickets_impresion(negocio_id, estatus);

-- RLS Policy
ALTER TABLE tickets_impresion ENABLE ROW LEVEL SECURITY;

CREATE POLICY tickets_select_own ON tickets_impresion
  FOR SELECT USING (negocio_id = (SELECT negocio_id FROM auth.users WHERE id = auth.uid())::UUID);

CREATE POLICY tickets_insert_own ON tickets_impresion
  FOR INSERT WITH CHECK (negocio_id = (SELECT negocio_id FROM auth.users WHERE id = auth.uid())::UUID);

CREATE POLICY tickets_update_own ON tickets_impresion
  FOR UPDATE USING (negocio_id = (SELECT negocio_id FROM auth.users WHERE id = auth.uid())::UUID)
  WITH CHECK (negocio_id = (SELECT negocio_id FROM auth.users WHERE id = auth.uid())::UUID);

CREATE POLICY tickets_delete_own ON tickets_impresion
  FOR DELETE USING (negocio_id = (SELECT negocio_id FROM auth.users WHERE id = auth.uid())::UUID);
