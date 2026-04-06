-- ============================================================================
-- MIGRATION 008: Sistema de Gestión de Inventario y Stock
-- ============================================================================

-- 1. Agregar campos de stock a tabla insumos existente
ALTER TABLE insumos 
ADD COLUMN IF NOT EXISTS stock_actual BIGINT DEFAULT 0,
ADD COLUMN IF NOT EXISTS stock_minimo BIGINT DEFAULT 0,
ADD COLUMN IF NOT EXISTS punto_reorden BIGINT DEFAULT 0;

-- Índice para búsquedas de stock bajo
CREATE INDEX IF NOT EXISTS idx_insumos_stock ON insumos(negocio_id, stock_actual) 
WHERE stock_actual <= stock_minimo;

-- ============================================================================
-- 2. Tabla: inventario_movimientos (Auditoría completa)
-- ============================================================================

CREATE TABLE IF NOT EXISTS inventario_movimientos (
  id BIGSERIAL PRIMARY KEY,
  negocio_id BIGINT NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  insumo_id BIGINT NOT NULL REFERENCES insumos(id) ON DELETE CASCADE,

  -- Tipo de movimiento
  tipo VARCHAR(20) NOT NULL, -- 'compra', 'consumo', 'ajuste', 'devolucion'
  cantidad BIGINT NOT NULL, -- positivo=entrada, negativo=salida

  -- Stock antes y después
  stock_anterior BIGINT NOT NULL,
  stock_nuevo BIGINT NOT NULL,

  -- Trazabilidad (qué venta/compra causó esto)
  origen_id BIGINT, -- venta_id si es consumo, NULL si es compra
  origen_tipo VARCHAR(20), -- 'venta', 'compra', 'ajuste'

  -- Descripción
  descripcion TEXT, -- "Consumo por venta #125", "Compra de proveedor XYZ"

  -- Auditoría
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Índices para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_inventario_movimientos_negocio 
  ON inventario_movimientos(negocio_id);
CREATE INDEX IF NOT EXISTS idx_inventario_movimientos_insumo 
  ON inventario_movimientos(negocio_id, insumo_id);
CREATE INDEX IF NOT EXISTS idx_inventario_movimientos_origen 
  ON inventario_movimientos(origen_id, origen_tipo);
CREATE INDEX IF NOT EXISTS idx_inventario_movimientos_fecha 
  ON inventario_movimientos(negocio_id, created_at DESC);

-- RLS: Row Level Security
ALTER TABLE inventario_movimientos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuarios ven solo movimientos de su negocio"
  ON inventario_movimientos FOR SELECT
  USING (auth.uid()::text = (SELECT owner_id::text FROM negocios WHERE id = negocio_id));

CREATE POLICY "Usuarios crean movimientos en su negocio"
  ON inventario_movimientos FOR INSERT
  WITH CHECK (auth.uid()::text = (SELECT owner_id::text FROM negocios WHERE id = negocio_id));

CREATE POLICY "Usuarios eliminan movimientos de su negocio"
  ON inventario_movimientos FOR DELETE
  USING (auth.uid()::text = (SELECT owner_id::text FROM negocios WHERE id = negocio_id));

-- ============================================================================
-- 3. Tabla: consumo_diario (Agregación para reportes rápidos)
-- ============================================================================

CREATE TABLE IF NOT EXISTS consumo_diario (
  id BIGSERIAL PRIMARY KEY,
  negocio_id BIGINT NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  insumo_id BIGINT NOT NULL REFERENCES insumos(id) ON DELETE CASCADE,

  -- Fecha y consumo
  fecha DATE NOT NULL,
  cantidad_consumida BIGINT NOT NULL,
  numero_ventas INT NOT NULL DEFAULT 1,

  -- Constraint: una fila por insumo/día
  UNIQUE(negocio_id, insumo_id, fecha)
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_consumo_diario_insumo 
  ON consumo_diario(negocio_id, insumo_id, fecha DESC);
CREATE INDEX IF NOT EXISTS idx_consumo_diario_fecha 
  ON consumo_diario(negocio_id, fecha DESC);

-- RLS: Row Level Security
ALTER TABLE consumo_diario ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuarios ven solo consumo de su negocio"
  ON consumo_diario FOR SELECT
  USING (auth.uid()::text = (SELECT owner_id::text FROM negocios WHERE id = negocio_id));

CREATE POLICY "Usuarios crean consumo en su negocio"
  ON consumo_diario FOR INSERT
  WITH CHECK (auth.uid()::text = (SELECT owner_id::text FROM negocios WHERE id = negocio_id));

CREATE POLICY "Usuarios actualizan consumo de su negocio"
  ON consumo_diario FOR UPDATE
  USING (auth.uid()::text = (SELECT owner_id::text FROM negocios WHERE id = negocio_id));

-- ============================================================================
-- FIN MIGRATION 008
-- ============================================================================
