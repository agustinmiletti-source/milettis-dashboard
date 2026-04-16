-- Migration 013: Agregar campo 'canal' a tabla ventas
-- Permite diferenciar entre ventas en local vs online/delivery
-- Fecha: 16 de abril de 2026

-- Agregar columna canal con valor por defecto 'local'
ALTER TABLE ventas
ADD COLUMN canal VARCHAR(20) DEFAULT 'local';

-- Agregar constraint para valores válidos
ALTER TABLE ventas
ADD CONSTRAINT ventas_canal_check
CHECK (canal IN ('local', 'online', 'delivery'));

-- Crear índice para queries rápidas por canal
CREATE INDEX idx_ventas_canal
ON ventas(negocio_id, canal, fecha_venta);

-- Crear índice compuesto para filtros frecuentes
CREATE INDEX idx_ventas_canal_metodo_pago
ON ventas(negocio_id, canal, metodo_pago, fecha_venta);

-- Comentarios para documentación
COMMENT ON COLUMN ventas.canal IS 'Canal de venta: local (mostrador), online (delivery/pedidos online), delivery (entregas/reservas)';
