-- Migration: Add ventas (sales) table for direct POS integration
-- Allows users to record sales directly in OpsBite with items, payment methods, and daily tracking

-- 1. Create ventas table
CREATE TABLE ventas (
  id SERIAL PRIMARY KEY,
  negocio_id INTEGER NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,

  -- Timestamps
  fecha_venta DATE NOT NULL,  -- Para filtrar por día/semana/mes
  fecha_hora TIMESTAMP NOT NULL,  -- Para ordenamiento preciso

  -- Dinero
  monto_total BIGINT NOT NULL,  -- En pesos (enteros, sin decimales)

  -- Items
  items JSONB NOT NULL,  -- [{receta_id?, nombre, cantidad, precio_unitario, subtotal}, ...]

  -- Metadata
  metodo_pago VARCHAR(50),  -- 'efectivo', 'tarjeta', 'transferencia'
  notas TEXT,

  -- Auditoría
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  -- Validations
  CONSTRAINT fecha_venta_check CHECK (fecha_venta <= CURRENT_DATE),
  CONSTRAINT monto_positivo CHECK (monto_total > 0)
);

-- 2. Create indexes for fast filtering
CREATE INDEX idx_ventas_negocio_id ON ventas(negocio_id);
CREATE INDEX idx_ventas_fecha ON ventas(negocio_id, fecha_venta);
CREATE INDEX idx_ventas_mes ON ventas(negocio_id, DATE_TRUNC('month', fecha_venta));
CREATE INDEX idx_ventas_hora ON ventas(negocio_id, fecha_hora DESC);

-- 3. Enable RLS on ventas
ALTER TABLE ventas ENABLE ROW LEVEL SECURITY;

-- 4. Create RLS policy for ventas (same as ventas_fudo)
CREATE POLICY "Users can only see their own sales" ON ventas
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

-- 5. Add "Ventas en el Local" income category if not exists
INSERT INTO ingresos_categorias (nombre, emoji, orden, negocio_id)
SELECT 'Ventas en el Local', '🛒',
  (SELECT COALESCE(MAX(orden), 0) + 1 FROM ingresos_categorias),
  id
FROM negocios
WHERE NOT EXISTS (
  SELECT 1 FROM ingresos_categorias
  WHERE nombre = 'Ventas en el Local' AND ingresos_categorias.negocio_id = negocios.id
)
ON CONFLICT DO NOTHING;
