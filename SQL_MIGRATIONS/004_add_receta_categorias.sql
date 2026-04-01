-- Migration: Add recipe categories for better product organization
-- Allows grouping recipes by predefined categories (Dulce, Salado, etc.)

-- 1. Create receta_categorias table
CREATE TABLE receta_categorias (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL UNIQUE,
  emoji VARCHAR(10),
  orden INTEGER DEFAULT 0
);

-- 2. Add categoria_id to recetas table
ALTER TABLE recetas ADD COLUMN categoria_id INTEGER REFERENCES receta_categorias(id) ON DELETE SET NULL;

-- 3. Insert default categories
INSERT INTO receta_categorias (nombre, emoji, orden) VALUES
  ('Dulce', '🍰', 1),
  ('Salado', '🥐', 2),
  ('Pastas', '🍝', 3),
  ('Pizza', '🍕', 4),
  ('Facturas', '🥯', 5),
  ('Pan', '🍞', 6),
  ('Menú', '📋', 7)
ON CONFLICT DO NOTHING;

-- 4. Create index for faster category lookups
CREATE INDEX idx_recetas_categoria_id ON recetas(categoria_id);
