-- Agregar categoría "Mercadería" a gastos_categorias si no existe
-- Para todos los negocios

INSERT INTO gastos_categorias (nombre, emoji, orden, negocio_id)
SELECT 'Mercadería', '📦', 14, id
FROM negocios
WHERE NOT EXISTS (
  SELECT 1 FROM gastos_categorias
  WHERE gastos_categorias.negocio_id = negocios.id
  AND gastos_categorias.nombre ILIKE '%mercader%'
);
