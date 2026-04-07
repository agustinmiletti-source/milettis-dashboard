-- Crear tabla ventas_pendientes para entregas sin ingreso automático
-- Simplificada: solo registra entrega y deduce stock

CREATE TABLE ventas_pendientes (
  id BIGSERIAL PRIMARY KEY,
  negocio_id BIGINT NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,

  -- Datos de la entrega
  fecha_venta DATE NOT NULL,
  fecha_hora TIMESTAMP NOT NULL,
  items JSONB NOT NULL, -- [{receta_id, nombre, cantidad, precio_unitario, subtotal}]
  monto_total BIGINT NOT NULL,

  -- Info del cliente
  cliente_nombre VARCHAR(100),
  cliente_telefono VARCHAR(20),

  -- Metadata
  tipo VARCHAR(50) DEFAULT 'delivery', -- 'delivery', 'reserva'
  notas TEXT,

  -- Timestamps
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  CONSTRAINT monto_positivo CHECK (monto_total > 0)
);

-- Índices para queries frecuentes
CREATE INDEX idx_ventas_pendientes_negocio ON ventas_pendientes(negocio_id);
CREATE INDEX idx_ventas_pendientes_fecha ON ventas_pendientes(negocio_id, fecha_venta DESC);

-- RLS: Usuarios solo ven entregas de su negocio
ALTER TABLE ventas_pendientes ENABLE ROW LEVEL SECURITY;

CREATE POLICY select_ventas_pendientes ON ventas_pendientes
  FOR SELECT USING (
    negocio_id IN (
      SELECT id FROM negocios WHERE owner_id = auth.uid()
    )
  );

CREATE POLICY insert_ventas_pendientes ON ventas_pendientes
  FOR INSERT WITH CHECK (
    negocio_id IN (
      SELECT id FROM negocios WHERE owner_id = auth.uid()
    )
  );

CREATE POLICY delete_ventas_pendientes ON ventas_pendientes
  FOR DELETE USING (
    negocio_id IN (
      SELECT id FROM negocios WHERE owner_id = auth.uid()
    )
  );
