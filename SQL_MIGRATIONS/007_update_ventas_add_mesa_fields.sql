-- Migration: Update Ventas table to support mesa (table) sales
-- Adds fields to link ventas to mesas and track table consumption sales

ALTER TABLE ventas ADD COLUMN mesa_id BIGINT REFERENCES mesas(id) ON DELETE SET NULL;
ALTER TABLE ventas ADD COLUMN es_mesa_consumo BOOLEAN DEFAULT FALSE;
ALTER TABLE ventas ADD COLUMN ticket_generado BIGINT REFERENCES tickets_impresion(id) ON DELETE SET NULL;

-- Indexes for better query performance
CREATE INDEX idx_ventas_mesa_id ON ventas(mesa_id);
CREATE INDEX idx_ventas_es_mesa_consumo ON ventas(negocio_id, es_mesa_consumo);
CREATE INDEX idx_ventas_ticket_generado ON ventas(ticket_generado);
