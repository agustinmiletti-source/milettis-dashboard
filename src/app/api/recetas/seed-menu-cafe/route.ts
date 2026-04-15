import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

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

export async function POST(req: NextRequest) {
  try {
    // Usar requireAuth para obtener la sesión autenticada del usuario
    const { supabase, negocioId } = await requireAuth();

    // 1. Ensure categories exist
    const categoriasNecesarias = ['☕ Café', '🧊 Bebidas Frías', '🥐 Desayunos y Meriendas'];
    const { data: categorias, error: catError } = await supabase
      .from('receta_categorias')
      .select('id, nombre')
      .in('nombre', categoriasNecesarias);

    if (catError) {
      return NextResponse.json({ error: 'Error al obtener categorías', details: catError.message }, { status: 500 });
    }

    const categoriaMap = new Map(categorias?.map(c => [c.nombre, c.id]) || []);

    // Create missing categories
    const emojisMap: { [key: string]: string } = {
      '☕ Café': '☕',
      '🧊 Bebidas Frías': '🧊',
      '🥐 Desayunos y Meriendas': '🥐',
    };

    let orden = 8;
    for (const catName of categoriasNecesarias) {
      if (!categoriaMap.has(catName)) {
        const { data: newCat, error: createError } = await supabase
          .from('receta_categorias')
          .insert({ nombre: catName, emoji: emojisMap[catName], orden })
          .select()
          .single();

        if (!createError && newCat) {
          categoriaMap.set(catName, newCat.id);
        }
      }
      orden++;
    }

    // 2. Insert menu items
    let insertadas = 0;
    const resultados = [];

    for (const item of MENU_ITEMS) {
      const categoriaId = categoriaMap.get(item.categoria);
      if (!categoriaId) {
        resultados.push({ nombre: item.nombre, status: 'error', mensaje: 'Categoría no encontrada' });
        continue;
      }

      const { data: receta, error: recError } = await supabase
        .from('recetas')
        .insert({
          nombre: item.nombre,
          tipo: 'simple',
          precio_venta: item.precio,
          unidades_rinde: 1,
          negocio_id: negocioId,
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
          resultados.push({ nombre: item.nombre, status: 'existe', mensaje: 'Ya existe' });
        } else {
          resultados.push({ nombre: item.nombre, status: 'error', mensaje: recError.message });
        }
      } else {
        resultados.push({ nombre: item.nombre, status: 'creada', precio: item.precio });
        insertadas++;
      }
    }

    return NextResponse.json({
      success: true,
      insertadas,
      total: MENU_ITEMS.length,
      resultados,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return NextResponse.json({ error: 'Error interno', details: errorMessage }, { status: 500 });
  }
}
