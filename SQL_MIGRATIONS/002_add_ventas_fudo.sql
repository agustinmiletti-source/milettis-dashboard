-- Migration: Add FUDO sales integration
-- Creates ventas_fudo table to store POS sales from FUDO

-- 1. Create ventas_fudo table
CREATE TABLE ventas_fudo (
  id SERIAL PRIMARY KEY,
  negocio_id INTEGER NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,

  -- Datos del ticket
  fudo_ticket_id TEXT NOT NULL, -- ID único de FUDO
  fecha_venta TIMESTAMP NOT NULL, -- Cuándo ocurrió la venta
  monto_total BIGINT NOT NULL, -- En centavos (ej: 5250 = $52.50)

  -- Items vendidos (JSON para flexibilidad)
  items JSONB NOT NULL, -- [{nombre: str, cantidad: int, precio_unitario: int}, ...]

  -- Sincronización
  sincronizado_a_ingresos BOOLEAN DEFAULT FALSE, -- Si ya se sumó a ingresos_mensuales

  -- Metadata
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  -- Constraints
  CONSTRAINT unique_ticket_per_negocio UNIQUE(negocio_id, fudo_ticket_id)
);

-- 2. Create indexes
CREATE INDEX idx_ventas_fudo_negocio_id ON ventas_fudo(negocio_id);
CREATE INDEX idx_ventas_fudo_fudo_ticket_id ON ventas_fudo(negocio_id, fudo_ticket_id);
CREATE INDEX idx_ventas_fudo_fecha_venta ON ventas_fudo(negocio_id, fecha_venta);
CREATE INDEX idx_ventas_fudo_sincronizado ON ventas_fudo(negocio_id, sincronizado_a_ingresos);

-- 3. Enable RLS on ventas_fudo
ALTER TABLE ventas_fudo ENABLE ROW LEVEL SECURITY;

-- 4. Create RLS policy for ventas_fudo
CREATE POLICY "Users can only see their own sales" ON ventas_fudo
  FOR ALL
  USING (
    negocio_id IN (
      SELECT negocio_id FROM negocios WHERE owner_id = auth.uid()
    )
  )
  WITH CHECK (
    negocio_id IN (
      SELECT negocio_id FROM negocios WHERE owner_id = auth.uid()
    )
  );

-- 5. Add FUDO as an income category if not exists
INSERT INTO ingresos_categorias (nombre, emoji, orden, negocio_id)
SELECT 'FUDO', '🔲',
  (SELECT COALESCE(MAX(orden), 0) + 1 FROM ingresos_categorias),
  negocio_id
FROM negocios
WHERE NOT EXISTS (
  SELECT 1 FROM ingresos_categorias
  WHERE nombre = 'FUDO' AND ingresos_categorias.negocio_id = negocios.negocio_id
)
ON CONFLICT DO NOTHING;
