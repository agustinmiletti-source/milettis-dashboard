-- Migration: Add Milanesa and Suprema combinations with sides
-- Adds 20 recipes combining:
-- - Milanesa, Suprema, Milanesa a la Napolitana, Suprema a la Napolitana
-- - with Papas Fritas, Puré, Puré Mixto, Fideos, Ensalada

-- IMPORTANT: Replace YOUR_NEGOCIO_ID with your actual negocio_id before executing

INSERT INTO recetas (nombre, tipo, costo_envase, otros_costos, precio_venta, unidades_rinde, unidades_vendidas_dia, negocio_id, categoria_id, created_at, updated_at)
VALUES
-- Milanesa combinations (base: 1300, sides: 550-650)
('Milanesa con Papas Fritas', 'simple', 0, 0, 1850, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Milanesa con Puré', 'simple', 0, 0, 1850, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Milanesa con Puré Mixto', 'simple', 0, 0, 1900, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Milanesa con Fideos', 'simple', 0, 0, 1950, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Milanesa con Ensalada', 'simple', 0, 0, 1800, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),

-- Suprema combinations (same as Milanesa)
('Suprema con Papas Fritas', 'simple', 0, 0, 1850, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Suprema con Puré', 'simple', 0, 0, 1850, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Suprema con Puré Mixto', 'simple', 0, 0, 1900, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Suprema con Fideos', 'simple', 0, 0, 1950, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Suprema con Ensalada', 'simple', 0, 0, 1800, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),

-- Milanesa a la Napolitana combinations (base: 1550, sides: 550-650)
('Milanesa a la Napolitana con Papas Fritas', 'simple', 0, 0, 2100, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Milanesa a la Napolitana con Puré', 'simple', 0, 0, 2100, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Milanesa a la Napolitana con Puré Mixto', 'simple', 0, 0, 2150, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Milanesa a la Napolitana con Fideos', 'simple', 0, 0, 2200, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Milanesa a la Napolitana con Ensalada', 'simple', 0, 0, 2050, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),

-- Suprema a la Napolitana combinations (same as Milanesa a la Napolitana)
('Suprema a la Napolitana con Papas Fritas', 'simple', 0, 0, 2100, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Suprema a la Napolitana con Puré', 'simple', 0, 0, 2100, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Suprema a la Napolitana con Puré Mixto', 'simple', 0, 0, 2150, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Suprema a la Napolitana con Fideos', 'simple', 0, 0, 2200, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW()),
('Suprema a la Napolitana con Ensalada', 'simple', 0, 0, 2050, 1, 0, 'YOUR_NEGOCIO_ID', 7, NOW(), NOW());
