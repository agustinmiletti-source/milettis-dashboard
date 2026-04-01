-- Migration: Add gasto subcategories for detailed expense tracking
-- Allows breaking down expenses into sub-categories (e.g., Mercadería → Verdulería, Carnicería)

-- 1. Create gasto_subcategorias table
CREATE TABLE gasto_subcategorias (
  id SERIAL PRIMARY KEY,
  gasto_categoria_id INTEGER NOT NULL REFERENCES gastos_categorias(id) ON DELETE CASCADE,
  nombre VARCHAR(100) NOT NULL,
  emoji VARCHAR(10),
  orden INTEGER DEFAULT 0,
  UNIQUE(gasto_categoria_id, nombre)
);

-- 2. Add subcategory column to gastos_mensuales
ALTER TABLE gastos_mensuales ADD COLUMN gasto_subcategoria_id INTEGER REFERENCES gasto_subcategorias(id) ON DELETE SET NULL;

-- 3. Create index for subcategory lookups
CREATE INDEX idx_gasto_subcategorias_categoria ON gasto_subcategorias(gasto_categoria_id);
CREATE INDEX idx_gastos_mensuales_subcategoria ON gastos_mensuales(gasto_subcategoria_id);

-- 4. Insert default subcategories for main categories

-- Mercadería (Mercado, Verdulería, Carnicería, etc.)
INSERT INTO gasto_subcategorias (gasto_categoria_id, nombre, emoji, orden)
SELECT id, 'Verdulería', '🥬', 1 FROM gastos_categorias WHERE nombre = 'Mercadería'
UNION ALL
SELECT id, 'Carnicería', '🥩', 2 FROM gastos_categorias WHERE nombre = 'Mercadería'
UNION ALL
SELECT id, 'Lácteos', '🧈', 3 FROM gastos_categorias WHERE nombre = 'Mercadería'
UNION ALL
SELECT id, 'Secos', '🌾', 4 FROM gastos_categorias WHERE nombre = 'Mercadería'
UNION ALL
SELECT id, 'Bebidas', '🥤', 5 FROM gastos_categorias WHERE nombre = 'Mercadería'
UNION ALL
SELECT id, 'Otros', '📦', 6 FROM gastos_categorias WHERE nombre = 'Mercadería'
ON CONFLICT DO NOTHING;

-- Servicios (Electricidad, Gas, Agua, Internet)
INSERT INTO gasto_subcategorias (gasto_categoria_id, nombre, emoji, orden)
SELECT id, 'Electricidad', '⚡', 1 FROM gastos_categorias WHERE nombre = 'Servicios'
UNION ALL
SELECT id, 'Gas', '🔥', 2 FROM gastos_categorias WHERE nombre = 'Servicios'
UNION ALL
SELECT id, 'Agua', '💧', 3 FROM gastos_categorias WHERE nombre = 'Servicios'
UNION ALL
SELECT id, 'Internet', '📡', 4 FROM gastos_categorias WHERE nombre = 'Servicios'
UNION ALL
SELECT id, 'Teléfono', '☎️', 5 FROM gastos_categorias WHERE nombre = 'Servicios'
ON CONFLICT DO NOTHING;

-- Personal (Sueldos, Comisiones, Seguro)
INSERT INTO gasto_subcategorias (gasto_categoria_id, nombre, emoji, orden)
SELECT id, 'Sueldos', '👨‍💼', 1 FROM gastos_categorias WHERE nombre = 'Personal'
UNION ALL
SELECT id, 'Comisiones', '💰', 2 FROM gastos_categorias WHERE nombre = 'Personal'
UNION ALL
SELECT id, 'Seguro', '🛡️', 3 FROM gastos_categorias WHERE nombre = 'Personal'
ON CONFLICT DO NOTHING;

-- Otros (para categorías dinámicas)
INSERT INTO gasto_subcategorias (gasto_categoria_id, nombre, emoji, orden)
SELECT id, 'Varios', '📝', 1 FROM gastos_categorias WHERE nombre NOT IN ('Mercadería', 'Servicios', 'Personal')
ON CONFLICT DO NOTHING;
