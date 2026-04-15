-- Migration: Add Menu Café recipes
-- Adds all café menu items with prices

-- Note: This script needs to be run per user.
-- The recetas will be inserted with placeholder negocio_id
-- You need to update it with the actual negocio_id for each user

-- Get category IDs (these are shared across all users)
-- ☕ Café, 🧊 Bebidas Frías, 🥐 Desayunos y Meriendas

-- CAFÉ products
INSERT INTO recetas (nombre, tipo, precio_venta, unidades_rinde, negocio_id, categoria_id, costo_envase, otros_costos, unidades_vendidas_dia)
SELECT 'Latte', 'simple', 5000, 1, negocio_id,
  (SELECT id FROM receta_categorias WHERE nombre = '☕ Café' LIMIT 1),
  0, 0, 0
FROM negocios LIMIT 1;

INSERT INTO recetas (nombre, tipo, precio_venta, unidades_rinde, negocio_id, categoria_id, costo_envase, otros_costos, unidades_vendidas_dia)
SELECT 'Capuchino', 'simple', 5500, 1, negocio_id,
  (SELECT id FROM receta_categorias WHERE nombre = '☕ Café' LIMIT 1),
  0, 0, 0
FROM negocios LIMIT 1;

INSERT INTO recetas (nombre, tipo, precio_venta, unidades_rinde, negocio_id, categoria_id, costo_envase, otros_costos, unidades_vendidas_dia)
SELECT 'Cortado', 'simple', 4000, 1, negocio_id,
  (SELECT id FROM receta_categorias WHERE nombre = '☕ Café' LIMIT 1),
  0, 0, 0
FROM negocios LIMIT 1;

INSERT INTO recetas (nombre, tipo, precio_venta, unidades_rinde, negocio_id, categoria_id, costo_envase, otros_costos, unidades_vendidas_dia)
SELECT 'Americano', 'simple', 4500, 1, negocio_id,
  (SELECT id FROM receta_categorias WHERE nombre = '☕ Café' LIMIT 1),
  0, 0, 0
FROM negocios LIMIT 1;

-- BEBIDAS FRÍAS products
INSERT INTO recetas (nombre, tipo, precio_venta, unidades_rinde, negocio_id, categoria_id, costo_envase, otros_costos, unidades_vendidas_dia)
SELECT 'Frappé de Frutilla', 'simple', 7000, 1, negocio_id,
  (SELECT id FROM receta_categorias WHERE nombre = '🧊 Bebidas Frías' LIMIT 1),
  0, 0, 0
FROM negocios LIMIT 1;

INSERT INTO recetas (nombre, tipo, precio_venta, unidades_rinde, negocio_id, categoria_id, costo_envase, otros_costos, unidades_vendidas_dia)
SELECT 'Frappé de Café', 'simple', 7000, 1, negocio_id,
  (SELECT id FROM receta_categorias WHERE nombre = '🧊 Bebidas Frías' LIMIT 1),
  0, 0, 0
FROM negocios LIMIT 1;

INSERT INTO recetas (nombre, tipo, precio_venta, unidades_rinde, negocio_id, categoria_id, costo_envase, otros_costos, unidades_vendidas_dia)
SELECT 'Exprimido de Naranja', 'simple', 5500, 1, negocio_id,
  (SELECT id FROM receta_categorias WHERE nombre = '🧊 Bebidas Frías' LIMIT 1),
  0, 0, 0
FROM negocios LIMIT 1;

INSERT INTO recetas (nombre, tipo, precio_venta, unidades_rinde, negocio_id, categoria_id, costo_envase, otros_costos, unidades_vendidas_dia)
SELECT 'Licuado de Banana', 'simple', 6000, 1, negocio_id,
  (SELECT id FROM receta_categorias WHERE nombre = '🧊 Bebidas Frías' LIMIT 1),
  0, 0, 0
FROM negocios LIMIT 1;

INSERT INTO recetas (nombre, tipo, precio_venta, unidades_rinde, negocio_id, categoria_id, costo_envase, otros_costos, unidades_vendidas_dia)
SELECT 'Limonada', 'simple', 5500, 1, negocio_id,
  (SELECT id FROM receta_categorias WHERE nombre = '🧊 Bebidas Frías' LIMIT 1),
  0, 0, 0
FROM negocios LIMIT 1;

INSERT INTO recetas (nombre, tipo, precio_venta, unidades_rinde, negocio_id, categoria_id, costo_envase, otros_costos, unidades_vendidas_dia)
SELECT 'Limonada con Menta y Jengibre', 'simple', 6500, 1, negocio_id,
  (SELECT id FROM receta_categorias WHERE nombre = '🧊 Bebidas Frías' LIMIT 1),
  0, 0, 0
FROM negocios LIMIT 1;

-- DESAYUNOS Y MERIENDAS products
INSERT INTO recetas (nombre, tipo, precio_venta, unidades_rinde, negocio_id, categoria_id, costo_envase, otros_costos, unidades_vendidas_dia)
SELECT 'Budín de Vainilla o Limón', 'simple', 4500, 1, negocio_id,
  (SELECT id FROM receta_categorias WHERE nombre = '🥐 Desayunos y Meriendas' LIMIT 1),
  0, 0, 0
FROM negocios LIMIT 1;

INSERT INTO recetas (nombre, tipo, precio_venta, unidades_rinde, negocio_id, categoria_id, costo_envase, otros_costos, unidades_vendidas_dia)
SELECT 'Alfajor de Maicena Grande', 'simple', 5500, 1, negocio_id,
  (SELECT id FROM receta_categorias WHERE nombre = '🥐 Desayunos y Meriendas' LIMIT 1),
  0, 0, 0
FROM negocios LIMIT 1;

INSERT INTO recetas (nombre, tipo, precio_venta, unidades_rinde, negocio_id, categoria_id, costo_envase, otros_costos, unidades_vendidas_dia)
SELECT 'Infusión + 3 Chipa', 'simple', 8000, 1, negocio_id,
  (SELECT id FROM receta_categorias WHERE nombre = '🥐 Desayunos y Meriendas' LIMIT 1),
  0, 0, 0
FROM negocios LIMIT 1;

INSERT INTO recetas (nombre, tipo, precio_venta, unidades_rinde, negocio_id, categoria_id, costo_envase, otros_costos, unidades_vendidas_dia)
SELECT 'Infusión + Tostado', 'simple', 9000, 1, negocio_id,
  (SELECT id FROM receta_categorias WHERE nombre = '🥐 Desayunos y Meriendas' LIMIT 1),
  0, 0, 0
FROM negocios LIMIT 1;

INSERT INTO recetas (nombre, tipo, precio_venta, unidades_rinde, negocio_id, categoria_id, costo_envase, otros_costos, unidades_vendidas_dia)
SELECT 'Avocado Toast', 'simple', 9000, 1, negocio_id,
  (SELECT id FROM receta_categorias WHERE nombre = '🥐 Desayunos y Meriendas' LIMIT 1),
  0, 0, 0
FROM negocios LIMIT 1;
