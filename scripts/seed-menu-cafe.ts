/**
 * Script para cargar el Menú Café con todas las recetas
 * Uso: npx ts-node scripts/seed-menu-cafe.ts
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('❌ Faltan variables de entorno NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const MENU_ITEMS = [
  // CAFÉ
  { nombre: 'Latte', categoria: '☕ Café', precio: 5000 },
  { nombre: 'Capuchino', categoria: '☕ Café', precio: 5500 },
  { nombre: 'Cortado', categoria: '☕ Café', precio: 4000 },
  { nombre: 'Americano', categoria: '☕ Café', precio: 4500 },

  // BEBIDAS FRÍAS
  { nombre: 'Frappé de Frutilla', categoria: '🧊 Bebidas Frías', precio: 7000 },
  { nombre: 'Frappé de Café', categoria: '🧊 Bebidas Frías', precio: 7000 },
  { nombre: 'Exprimido de Naranja', categoria: '🧊 Bebidas Frías', precio: 5500 },
  { nombre: 'Licuado de Banana', categoria: '🧊 Bebidas Frías', precio: 6000 },
  { nombre: 'Limonada', categoria: '🧊 Bebidas Frías', precio: 5500 },
  { nombre: 'Limonada con Menta y Jengibre', categoria: '🧊 Bebidas Frías', precio: 6500 },

  // DESAYUNOS Y MERIENDAS
  { nombre: 'Budín de Vainilla o Limón', categoria: '🥐 Desayunos y Meriendas', precio: 4500 },
  { nombre: 'Alfajor de Maicena Grande', categoria: '🥐 Desayunos y Meriendas', precio: 5500 },
  { nombre: 'Infusión + 3 Chipa', categoria: '🥐 Desayunos y Meriendas', precio: 8000 },
  { nombre: 'Infusión + Tostado', categoria: '🥐 Desayunos y Meriendas', precio: 9000 },
  { nombre: 'Avocado Toast', categoria: '🥐 Desayunos y Meriendas', precio: 9000 },
];

async function seedMenuCafe() {
  try {
    console.log('🍰 Iniciando carga del Menú Café...\n');

    // 1. Get all users (negocios)
    const { data: negocios, error: negError } = await supabase
      .from('negocios')
      .select('id, nombre');

    if (negError || !negocios || negocios.length === 0) {
      console.error('❌ Error al obtener negocios:', negError?.message);
      return;
    }

    console.log(`📋 Encontrados ${negocios.length} negocio(s)`);

    // 2. Ensure categories exist
    const categoriasNecesarias = ['☕ Café', '🧊 Bebidas Frías', '🥐 Desayunos y Meriendas'];
    const { data: categorias, error: catError } = await supabase
      .from('receta_categorias')
      .select('id, nombre')
      .in('nombre', categoriasNecesarias);

    if (catError) {
      console.error('❌ Error al obtener categorías:', catError.message);
      return;
    }

    const categoriaMap = new Map(categorias?.map(c => [c.nombre, c.id]) || []);

    // Check if categories are missing
    const categoriasCreadas = [];
    for (const catName of categoriasNecesarias) {
      if (!categoriaMap.has(catName)) {
        const emoji = catName.split(' ')[0];
        const { data: newCat, error: createError } = await supabase
          .from('receta_categorias')
          .insert({ nombre: catName, emoji, orden: 8 + categoriasCreadas.length })
          .select()
          .single();

        if (createError) {
          console.error(`❌ Error al crear categoría ${catName}:`, createError.message);
          continue;
        }

        categoriaMap.set(catName, newCat.id);
        categoriasCreadas.push(catName);
        console.log(`✅ Categoría creada: ${catName}`);
      }
    }

    if (categoriasCreadas.length > 0) {
      console.log(`\n✅ ${categoriasCreadas.length} categoría(s) nueva(s) creada(s)\n`);
    } else {
      console.log('✅ Todas las categorías ya existen\n');
    }

    // 3. For each negocio, insert menu items
    let totalInsertadas = 0;
    for (const negocio of negocios) {
      console.log(`\n📝 Cargando recetas para: ${negocio.nombre}`);

      for (const item of MENU_ITEMS) {
        const categoriaId = categoriaMap.get(item.categoria);
        if (!categoriaId) {
          console.warn(`⚠️  Categoría no encontrada para ${item.nombre}`);
          continue;
        }

        const { data: receta, error: recError } = await supabase
          .from('recetas')
          .insert({
            nombre: item.nombre,
            tipo: 'simple',
            precio_venta: item.precio,
            unidades_rinde: 1,
            negocio_id: negocio.id,
            categoria_id: categoriaId,
            costo_envase: 0,
            otros_costos: 0,
            unidades_vendidas_dia: 0,
          })
          .select()
          .single();

        if (recError) {
          // Check if it's a duplicate
          if (recError.code === '23505' || recError.message.includes('duplicate')) {
            console.log(`   ℹ️  ${item.nombre} (ya existe)`);
          } else {
            console.error(`   ❌ Error al crear ${item.nombre}:`, recError.message);
          }
        } else {
          console.log(`   ✅ ${item.nombre} ($${item.precio})`);
          totalInsertadas++;
        }
      }
    }

    console.log(`\n🎉 Carga completada! ${totalInsertadas} receta(s) nueva(s) insertada(s)`);
  } catch (error) {
    console.error('❌ Error general:', error);
    process.exit(1);
  }
}

seedMenuCafe();
