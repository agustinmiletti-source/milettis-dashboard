-- Migration: Add Mesas (Tables) table
-- Tracks physical tables/seating in the restaurant

CREATE TABLE mesas (
  id BIGSERIAL PRIMARY KEY,
  negocio_id UUID NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,

  -- Mesa info
  numero INT NOT NULL,
  capacidad INT DEFAULT 4,
  estado VARCHAR(20) DEFAULT 'libre', -- 'libre', 'ocupada', 'pagando'

  -- Consumo
  items JSONB NOT NULL DEFAULT '[]', -- [{id, receta_id?, nombre, cantidad, precio_unitario, subtotal}, ...]
  total_consumido BIGINT DEFAULT 0, -- En pesos

  -- Timestamps
  fecha_abierta TIMESTAMP,
  fecha_cierre TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  -- Constraints
  UNIQUE(negocio_id, numero)
);

-- Indexes
CREATE INDEX idx_mesas_negocio_id ON mesas(negocio_id);
CREATE INDEX idx_mesas_estado ON mesas(negocio_id, estado);
CREATE INDEX idx_mesas_fecha_abierta ON mesas(negocio_id, fecha_abierta);

-- RLS Policy
ALTER TABLE mesas ENABLE ROW LEVEL SECURITY;

CREATE POLICY mesas_select_own ON mesas
  FOR SELECT USING (negocio_id = (SELECT negocio_id FROM auth.users WHERE id = auth.uid())::UUID);

CREATE POLICY mesas_insert_own ON mesas
  FOR INSERT WITH CHECK (negocio_id = (SELECT negocio_id FROM auth.users WHERE id = auth.uid())::UUID);

CREATE POLICY mesas_update_own ON mesas
  FOR UPDATE USING (negocio_id = (SELECT negocio_id FROM auth.users WHERE id = auth.uid())::UUID)
  WITH CHECK (negocio_id = (SELECT negocio_id FROM auth.users WHERE id = auth.uid())::UUID);

CREATE POLICY mesas_delete_own ON mesas
  FOR DELETE USING (negocio_id = (SELECT negocio_id FROM auth.users WHERE id = auth.uid())::UUID);
