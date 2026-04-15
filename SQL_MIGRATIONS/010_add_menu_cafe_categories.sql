-- Migration: Add Menu Café categories
-- Adds Café, Bebidas Frías, and Desayunos y Meriendas categories

INSERT INTO receta_categorias (nombre, emoji, orden) VALUES
  ('☕ Café', '☕', 8),
  ('🧊 Bebidas Frías', '🧊', 9),
  ('🥐 Desayunos y Meriendas', '🥐', 10)
ON CONFLICT DO NOTHING;
