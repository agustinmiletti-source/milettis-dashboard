import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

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
    // Create Supabase client - uses service role key or anon key
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

    const supabase = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false },
    });

    // Get negocio_id from query param or get the first one
    const negocioIdParam = req.nextUrl.searchParams.get('negocio_id');
    let negocioId: number;

    if (negocioIdParam) {
      negocioId = parseInt(negocioIdParam);
    } else {
      // This will fail if user isn't logged in, but that's fine for testing
      // In production, pass negocio_id as query param
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json(
          { error: 'Usuario no autenticado. Usa ?negocio_id=ID para especificar el negocio.' },
          { status: 401 }
        );
      }

      // Get negocio from user
      const { data: negocio } = await supabase
        .from('negocios')
        .select('id')
        .eq('user_id', user.id)
        .limit(1)
        .single();

      if (!negocio) {
        return NextResponse.json(
          { error: 'No se encontró negocio para este usuario' },
          { status: 404 }
        );
      }
      negocioId = negocio.id;
    }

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
