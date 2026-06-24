-- EJECUTAR EN SUPABASE SQL EDITOR
-- Esta funcion seedea datos de ejemplo para un usuario nuevo
-- Usa SECURITY DEFINER para bypassear RLS

CREATE OR REPLACE FUNCTION seed_new_user(p_user_id uuid, p_negocio_name text DEFAULT 'Mi Negocio')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_negocio_id integer;
  v_cat_id integer;
  v_cat_map jsonb := '{}';
  v_ins_map jsonb := '{}';
  v_ins_id integer;
  v_receta_id integer;
  v_cat record;
  v_ins record;
BEGIN
  -- Find or create negocio
  SELECT id INTO v_negocio_id FROM negocios WHERE owner_id = p_user_id;

  IF v_negocio_id IS NULL THEN
    INSERT INTO negocios (nombre, owner_id) VALUES (p_negocio_name, p_user_id)
    RETURNING id INTO v_negocio_id;
  END IF;

  -- Ensure the owner membership exists for multi-negocio access control.
  INSERT INTO negocio_members (negocio_id, user_id, role, status)
  VALUES (v_negocio_id, p_user_id, 'owner', 'active')
  ON CONFLICT (negocio_id, user_id) DO UPDATE
  SET role = 'owner',
      status = 'active',
      updated_at = now();

  -- Check if already seeded
  IF EXISTS (SELECT 1 FROM insumos WHERE negocio_id = v_negocio_id LIMIT 1) THEN
    RETURN jsonb_build_object('message', 'Already seeded', 'negocio_id', v_negocio_id);
  END IF;

  -- Create categories
  FOR v_cat IN
    SELECT * FROM (VALUES
      ('Harinas y Secos', '🌾'),
      ('Lacteos', '🥛'),
      ('Huevos', '🥚'),
      ('Carnes y Fiambres', '🍖'),
      ('Verduras y Frutas', '🥕'),
      ('Aceites y Condimentos', '🫙'),
      ('Envases', '📦')
    ) AS t(nombre, emoji)
  LOOP
    SELECT id INTO v_cat_id FROM categorias WHERE nombre = v_cat.nombre AND negocio_id = v_negocio_id;
    IF v_cat_id IS NULL THEN
      INSERT INTO categorias (nombre, emoji, negocio_id) VALUES (v_cat.nombre, v_cat.emoji, v_negocio_id)
      RETURNING id INTO v_cat_id;
    END IF;
    v_cat_map := v_cat_map || jsonb_build_object(v_cat.nombre, v_cat_id);
  END LOOP;

  -- Insert insumos
  FOR v_ins IN
    SELECT * FROM (VALUES
      ('Harinas y Secos', 'Harina 000', 'Bolsa 1 kg', 1, 'kg', 1200),
      ('Harinas y Secos', 'Harina integral', 'Bolsa 1 kg', 1, 'kg', 1800),
      ('Harinas y Secos', 'Harina de arroz', 'Bolsa 1 kg', 1, 'kg', 2500),
      ('Harinas y Secos', 'Almidon de maiz', 'Bolsa 1 kg', 1, 'kg', 1600),
      ('Harinas y Secos', 'Azucar', 'Bolsa 1 kg', 1, 'kg', 1200),
      ('Harinas y Secos', 'Sal fina', 'Paquete 500 g', 500, 'g', 600),
      ('Harinas y Secos', 'Levadura seca', 'Sobre 100 g', 100, 'g', 1800),
      ('Harinas y Secos', 'Polvo de hornear', 'Lata 200 g', 200, 'g', 1500),
      ('Harinas y Secos', 'Cacao en polvo', 'Paquete 200 g', 200, 'g', 3200),
      ('Harinas y Secos', 'Avena arrollada', 'Paquete 500 g', 500, 'g', 1400),
      ('Lacteos', 'Manteca', 'Pan 200 g', 200, 'g', 2800),
      ('Lacteos', 'Leche entera', 'Sachet 1 litro', 1, 'l', 1500),
      ('Lacteos', 'Crema de leche', 'Brick 200 ml', 200, 'ml', 2200),
      ('Lacteos', 'Queso crema', 'Pote 300 g', 300, 'g', 3500),
      ('Lacteos', 'Queso rallado', 'Paquete 100 g', 100, 'g', 2000),
      ('Lacteos', 'Dulce de leche', 'Pote 400 g', 400, 'g', 3600),
      ('Lacteos', 'Yogur natural', 'Pote 190 g', 190, 'g', 1200),
      ('Huevos', 'Huevo', 'Maple x 30 u', 30, 'u', 6000),
      ('Carnes y Fiambres', 'Jamon cocido', 'Por kg', 1, 'kg', 12000),
      ('Carnes y Fiambres', 'Queso en fetas', 'Paquete 150 g', 150, 'g', 3200),
      ('Carnes y Fiambres', 'Carne picada', 'Por kg', 1, 'kg', 8500),
      ('Carnes y Fiambres', 'Pechuga de pollo', 'Por kg', 1, 'kg', 7500),
      ('Verduras y Frutas', 'Tomate', 'Por kg', 1, 'kg', 3000),
      ('Verduras y Frutas', 'Cebolla', 'Por kg', 1, 'kg', 1500),
      ('Verduras y Frutas', 'Morron', 'Por kg', 1, 'kg', 5000),
      ('Verduras y Frutas', 'Zanahoria', 'Por kg', 1, 'kg', 2000),
      ('Verduras y Frutas', 'Limon', 'Por unidad', 1, 'u', 500),
      ('Verduras y Frutas', 'Manzana', 'Por kg', 1, 'kg', 3500),
      ('Verduras y Frutas', 'Banana', 'Por kg', 1, 'kg', 2500),
      ('Aceites y Condimentos', 'Aceite girasol', 'Botella 900 ml', 900, 'ml', 2800),
      ('Aceites y Condimentos', 'Aceite de oliva', 'Botella 500 ml', 500, 'ml', 6500),
      ('Aceites y Condimentos', 'Miel', 'Frasco 500 g', 500, 'g', 5000),
      ('Aceites y Condimentos', 'Esencia de vainilla', 'Frasco 60 ml', 60, 'ml', 1800),
      ('Aceites y Condimentos', 'Canela', 'Sobre 25 g', 25, 'g', 800),
      ('Aceites y Condimentos', 'Oregano', 'Sobre 25 g', 25, 'g', 500),
      ('Aceites y Condimentos', 'Chocolate cobertura', 'Tableta 1 kg', 1, 'kg', 12000),
      ('Aceites y Condimentos', 'Dulce de membrillo', 'Barra 500 g', 500, 'g', 2500),
      ('Envases', 'Bolsa de papel', 'Paquete x 100 u', 100, 'u', 3500),
      ('Envases', 'Caja individual', 'Unidad', 1, 'u', 350),
      ('Envases', 'Bandeja descartable', 'Paquete x 25 u', 25, 'u', 2800),
      ('Envases', 'Film transparente', 'Rollo', 1, 'u', 3200),
      ('Envases', 'Papel manteca', 'Rollo', 1, 'u', 2500)
    ) AS t(cat, nombre, presentacion, cantidad, unidad, precio)
  LOOP
    INSERT INTO insumos (categoria_id, nombre, presentacion, cantidad, unidad, precio_presentacion, proveedor, notas, es_mezcla, negocio_id, updated_at)
    VALUES (
      (v_cat_map->>v_ins.cat)::integer,
      v_ins.nombre, v_ins.presentacion, v_ins.cantidad, v_ins.unidad, v_ins.precio,
      '', '', false, v_negocio_id, now()
    )
    RETURNING id INTO v_ins_id;
    v_ins_map := v_ins_map || jsonb_build_object(v_ins.nombre, v_ins_id);
  END LOOP;

  -- Create sample recipes
  -- Recipe 1: Medialunas
  INSERT INTO recetas (nombre, costo_envase, otros_costos, precio_venta, unidades_rinde, unidades_vendidas_dia, negocio_id)
  VALUES ('Medialunas', 0, 0, 5000, 12, 3, v_negocio_id)
  RETURNING id INTO v_receta_id;

  INSERT INTO receta_ingredientes (receta_id, insumo_id, cantidad, unidad, negocio_id) VALUES
    (v_receta_id, (v_ins_map->>'Harina 000')::int, 500, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Manteca')::int, 200, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Azucar')::int, 80, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Levadura seca')::int, 10, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Huevo')::int, 2, 'u', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Leche entera')::int, 100, 'ml', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Sal fina')::int, 5, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Esencia de vainilla')::int, 5, 'ml', v_negocio_id);

  -- Recipe 2: Budin de limon
  INSERT INTO recetas (nombre, costo_envase, otros_costos, precio_venta, unidades_rinde, unidades_vendidas_dia, negocio_id)
  VALUES ('Budin de limon', 350, 0, 8000, 1, 2, v_negocio_id)
  RETURNING id INTO v_receta_id;

  INSERT INTO receta_ingredientes (receta_id, insumo_id, cantidad, unidad, negocio_id) VALUES
    (v_receta_id, (v_ins_map->>'Harina 000')::int, 250, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Azucar')::int, 200, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Huevo')::int, 3, 'u', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Manteca')::int, 100, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Leche entera')::int, 100, 'ml', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Limon')::int, 2, 'u', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Polvo de hornear')::int, 10, 'g', v_negocio_id);

  -- Recipe 3: Tarta de jamon y queso
  INSERT INTO recetas (nombre, costo_envase, otros_costos, precio_venta, unidades_rinde, unidades_vendidas_dia, negocio_id)
  VALUES ('Tarta de jamon y queso', 0, 0, 12000, 8, 1, v_negocio_id)
  RETURNING id INTO v_receta_id;

  INSERT INTO receta_ingredientes (receta_id, insumo_id, cantidad, unidad, negocio_id) VALUES
    (v_receta_id, (v_ins_map->>'Harina 000')::int, 300, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Manteca')::int, 150, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Huevo')::int, 3, 'u', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Jamon cocido')::int, 200, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Queso crema')::int, 200, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Queso rallado')::int, 50, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Sal fina')::int, 5, 'g', v_negocio_id);

  -- Recipe 4: Brownie
  INSERT INTO recetas (nombre, costo_envase, otros_costos, precio_venta, unidades_rinde, unidades_vendidas_dia, negocio_id)
  VALUES ('Brownie', 0, 0, 6000, 12, 2, v_negocio_id)
  RETURNING id INTO v_receta_id;

  INSERT INTO receta_ingredientes (receta_id, insumo_id, cantidad, unidad, negocio_id) VALUES
    (v_receta_id, (v_ins_map->>'Chocolate cobertura')::int, 200, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Manteca')::int, 100, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Azucar')::int, 150, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Huevo')::int, 3, 'u', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Harina 000')::int, 80, 'g', v_negocio_id),
    (v_receta_id, (v_ins_map->>'Cacao en polvo')::int, 30, 'g', v_negocio_id);

  -- Seed gastos categories
  IF NOT EXISTS (SELECT 1 FROM gastos_categorias WHERE negocio_id = v_negocio_id LIMIT 1) THEN
    INSERT INTO gastos_categorias (nombre, emoji, orden, negocio_id) VALUES
      ('Alquiler', '🏠', 1, v_negocio_id),
      ('Seguro', '🛡️', 2, v_negocio_id),
      ('Luz', '💡', 3, v_negocio_id),
      ('Gas', '🔥', 4, v_negocio_id),
      ('Agua', '💧', 5, v_negocio_id),
      ('Internet / Telefono', '📶', 6, v_negocio_id),
      ('Sueldos', '👷', 7, v_negocio_id),
      ('Impuestos / Monotributo', '🏛️', 8, v_negocio_id),
      ('Mantenimiento', '🔧', 9, v_negocio_id),
      ('Transporte / Delivery', '🚚', 10, v_negocio_id),
      ('Limpieza', '🧹', 11, v_negocio_id),
      ('Marketing / Publicidad', '📣', 12, v_negocio_id),
      ('Otros', '📋', 13, v_negocio_id),
      ('Mercadería', '📦', 14, v_negocio_id);
  END IF;

  -- Seed ingresos categories
  IF NOT EXISTS (SELECT 1 FROM ingresos_categorias WHERE negocio_id = v_negocio_id LIMIT 1) THEN
    INSERT INTO ingresos_categorias (nombre, emoji, orden, negocio_id) VALUES
      ('Ventas en Local', '🏪', 1, v_negocio_id),
      ('Ventas Online', '🛒', 2, v_negocio_id),
      ('Delivery Apps', '📱', 3, v_negocio_id),
      ('Ventas por WhatsApp', '💬', 4, v_negocio_id),
      ('Ventas Mayoristas', '📦', 5, v_negocio_id),
      ('Otros Ingresos', '📋', 6, v_negocio_id);
  END IF;

  RETURN jsonb_build_object(
    'message', 'Seeded successfully',
    'negocio_id', v_negocio_id,
    'insumos', 42,
    'recetas', 4
  );
END;
$$;
