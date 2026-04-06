-- Migration: Add Impresoras Config table
-- Stores printer configuration for ESCPOS thermal printers

CREATE TABLE impresoras_config (
  id BIGSERIAL PRIMARY KEY,
  negocio_id UUID NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,

  -- Printer info
  nombre VARCHAR(100) NOT NULL,
  tipo VARCHAR(50) NOT NULL, -- 'ESCPOS_USB', 'ESCPOS_NETWORK'

  -- Connection details
  puerto_usb VARCHAR(50), -- '/dev/ttyUSB0', 'COM1', etc.
  ip_red VARCHAR(50), -- '192.168.1.100'
  puerto_red INT DEFAULT 9100,

  -- Status
  activa BOOLEAN DEFAULT TRUE,
  ultimo_test TIMESTAMP,

  -- Metadata
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  -- Constraints
  UNIQUE(negocio_id, nombre)
);

-- Indexes
CREATE INDEX idx_impresoras_negocio_id ON impresoras_config(negocio_id);
CREATE INDEX idx_impresoras_activa ON impresoras_config(negocio_id, activa);

-- RLS Policy
ALTER TABLE impresoras_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY impresoras_select_own ON impresoras_config
  FOR SELECT USING (negocio_id = (SELECT negocio_id FROM auth.users WHERE id = auth.uid())::UUID);

CREATE POLICY impresoras_insert_own ON impresoras_config
  FOR INSERT WITH CHECK (negocio_id = (SELECT negocio_id FROM auth.users WHERE id = auth.uid())::UUID);

CREATE POLICY impresoras_update_own ON impresoras_config
  FOR UPDATE USING (negocio_id = (SELECT negocio_id FROM auth.users WHERE id = auth.uid())::UUID)
  WITH CHECK (negocio_id = (SELECT negocio_id FROM auth.users WHERE id = auth.uid())::UUID);

CREATE POLICY impresoras_delete_own ON impresoras_config
  FOR DELETE USING (negocio_id = (SELECT negocio_id FROM auth.users WHERE id = auth.uid())::UUID);
