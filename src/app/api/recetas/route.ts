import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getPrecioUnitario, Insumo } from '@/lib/db';
import { RecetaSchema } from '@/lib/validation';

export async function GET() {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { data: recetas } = await supabase
      .from('recetas')
      .select(`*, receta_categorias(id, nombre, emoji)`)
      .eq('negocio_id', negocioId)
      .order('nombre');
    const { data: allIngredientes } = await supabase.from('receta_ingredientes').select('*').eq('negocio_id', negocioId);
    const { data: allComposiciones } = await supabase.from('receta_composiciones').select('*').eq('negocio_id', negocioId);
    const { data: insumos } = await supabase.from('insumos').select('*').eq('negocio_id', negocioId);

    const insMap = new Map((insumos || []).map(i => [i.id, i]));
    const recetasMap = new Map((recetas || []).map(r => [r.id, r]));

    // Build a map to calculate costs for each recipe
    const calcularCostoReceta = (recetaId: number, visitados = new Set<number>()): number => {
      if (visitados.has(recetaId)) return 0;
      visitados.add(recetaId);

      const r = recetasMap.get(recetaId);
      if (!r) return 0;

      let costo = 0;

      if (r.tipo === 'simple') {
        // Calculate from ingredients
        const ingredientes = (allIngredientes || []).filter(ri => ri.receta_id === r.id);
        const costoIngredientes = ingredientes.reduce((sum: number, ri: any) => {
          const insumo = insMap.get(ri.insumo_id);
          const precioUnit = insumo ? getPrecioUnitario(insumo as Insumo) : 0;
          return sum + (ri.cantidad * precioUnit);
        }, 0);
        costo = costoIngredientes + (r.costo_envase || 0) + (r.otros_costos || 0);
      } else {
        // Calculate from component recipes
        const composiciones = (allComposiciones || []).filter(c => c.receta_id === r.id);
        const costoComponentes = composiciones.reduce((sum: number, comp: any) => {
          const compCosto = calcularCostoReceta(comp.componente_receta_id, visitados);
          const compRinde = recetasMap.get(comp.componente_receta_id)?.unidades_rinde || 1;
          const costoPorUnidad = compRinde > 0 ? compCosto / compRinde : compCosto;
          return sum + (costoPorUnidad * comp.cantidad_componente);
        }, 0);
        costo = costoComponentes + (r.costo_envase || 0) + (r.otros_costos || 0);
      }

      return costo;
    };

    const result = (recetas || []).map(r => {
      const ingredientes = (allIngredientes || []).filter(ri => ri.receta_id === r.id).map(ri => {
        const insumo = insMap.get(ri.insumo_id);
        const precioUnit = insumo ? getPrecioUnitario(insumo as Insumo) : 0;
        return { ...ri, insumo_nombre: insumo?.nombre || '', precio_unitario: precioUnit, costo: ri.cantidad * precioUnit };
      });

      const costoTotal = calcularCostoReceta(r.id);
      const costoPorUnidad = r.unidades_rinde > 0 ? costoTotal / r.unidades_rinde : costoTotal;
      const ganancia = r.precio_venta ? r.precio_venta - costoPorUnidad : null;
      const margen = r.precio_venta ? (r.precio_venta - costoPorUnidad) / r.precio_venta : null;
      const ingresoDiario = (r.unidades_vendidas_dia || 0) * (r.precio_venta || 0);

      // Get compositions if recipe is composed
      const composiciones = r.tipo === 'compuesta'
        ? (allComposiciones || []).filter(c => c.receta_id === r.id).map(comp => {
            const compReceta = recetasMap.get(comp.componente_receta_id);
            const compCosto = calcularCostoReceta(comp.componente_receta_id);
            const compRinde = compReceta?.unidades_rinde || 1;
            const costoPorUnidad = compRinde > 0 ? compCosto / compRinde : compCosto;
            return {
              receta_id: comp.componente_receta_id,
              receta_nombre: compReceta?.nombre || '',
              cantidad: comp.cantidad_componente,
              costo_unitario: costoPorUnidad,
            };
          })
        : undefined;

      const costoIngredientes = ingredientes.reduce((s: number, i: any) => s + i.costo, 0);
      const categoria = Array.isArray(r.receta_categorias) ? r.receta_categorias[0] : r.receta_categorias;
      return {
        ...r,
        categoria_id: r.categoria_id,
        categoria_nombre: categoria?.nombre || null,
        categoria_emoji: categoria?.emoji || null,
        ingredientes: r.tipo === 'simple' ? ingredientes : [],
        composiciones,
        costo_ingredientes: costoIngredientes,
        costo_total: costoTotal,
        costo_por_unidad: costoPorUnidad,
        ganancia,
        margen,
        ingreso_diario: ingresoDiario,
      };
    });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const body = await req.json();

    // Validate
    const validation = RecetaSchema.safeParse(body);
    if (!validation.success) {
      const fieldErrors = validation.error.flatten().fieldErrors;
      const errorMap = Object.fromEntries(
        Object.entries(fieldErrors).map(([key, messages]) => [
          key,
          messages?.[0] || "Error en validación"
        ])
      );
      return NextResponse.json({ fieldErrors: errorMap }, { status: 400 });
    }

    const { data: receta, error } = await supabase.from('recetas').insert({
      nombre: body.nombre, tipo: body.tipo || 'simple',
      costo_envase: body.costo_envase || 0, otros_costos: body.otros_costos || 0,
      precio_venta: body.precio_venta || 0, unidades_rinde: body.unidades_rinde || 1,
      unidades_vendidas_dia: body.unidades_vendidas_dia || 0, negocio_id: negocioId,
      equivale_a: body.equivale_a || 1, producto_base: body.producto_base || null,
      mostrar_en_ventas: body.mostrar_en_ventas !== false,
      categoria_id: body.categoria_id || null,
    }).select().single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Insert ingredients for simple recipes
    if (body.tipo === 'simple' && body.ingredientes?.length > 0) {
      await supabase.from('receta_ingredientes').insert(
        body.ingredientes.map((ing: any) => ({ receta_id: receta!.id, insumo_id: ing.insumo_id, cantidad: ing.cantidad, unidad: ing.unidad, negocio_id: negocioId }))
      );
    }

    // Insert compositions for composed recipes
    if (body.tipo === 'compuesta' && body.composiciones?.length > 0) {
      await supabase.from('receta_composiciones').insert(
        body.composiciones.map((comp: any) => ({ receta_id: receta!.id, componente_receta_id: comp.receta_id, cantidad_componente: comp.cantidad, negocio_id: negocioId }))
      );
    }

    return NextResponse.json({ id: receta!.id });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const body = await req.json();

    // Validación Zod
    const { id, ...dataToValidate } = body;
    const validation = RecetaSchema.safeParse(dataToValidate);
    if (!validation.success) {
      const fieldErrors = validation.error.flatten().fieldErrors;
      const errorMap = Object.fromEntries(
        Object.entries(fieldErrors).map(([key, messages]) => [
          key,
          messages?.[0] || "Error en validación"
        ])
      );
      return NextResponse.json({ fieldErrors: errorMap }, { status: 400 });
    }

    const { error } = await supabase.from('recetas').update({
      nombre: body.nombre, tipo: body.tipo || 'simple',
      costo_envase: body.costo_envase || 0, otros_costos: body.otros_costos || 0,
      precio_venta: body.precio_venta || 0, unidades_rinde: body.unidades_rinde || 1,
      unidades_vendidas_dia: body.unidades_vendidas_dia || 0,
      categoria_id: body.categoria_id || null,
      equivale_a: body.equivale_a || 1, producto_base: body.producto_base || null,
      mostrar_en_ventas: body.mostrar_en_ventas !== false,
    }).eq("id", body.id).eq('negocio_id', negocioId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Handle ingredients
    if (body.tipo === 'simple') {
      await supabase.from('receta_ingredientes').delete().eq('receta_id', body.id).eq('negocio_id', negocioId);
      if (body.ingredientes && body.ingredientes.length > 0) {
        await supabase.from('receta_ingredientes').insert(
          body.ingredientes.map((ing: any) => ({ receta_id: body.id, insumo_id: ing.insumo_id, cantidad: ing.cantidad, unidad: ing.unidad, negocio_id: negocioId }))
        );
      }
    } else {
      // For composed recipes, clear ingredients
      await supabase.from('receta_ingredientes').delete().eq('receta_id', body.id).eq('negocio_id', negocioId);
      // Insert custom ingredients if any
      if (body.ingredientes && body.ingredientes.length > 0) {
        await supabase.from('receta_ingredientes').insert(
          body.ingredientes.map((ing: any) => ({ receta_id: body.id, insumo_id: ing.insumo_id, cantidad: ing.cantidad, unidad: ing.unidad, negocio_id: negocioId }))
        );
      }
    }

    // Handle compositions
    if (body.tipo === 'compuesta') {
      await supabase.from('receta_composiciones').delete().eq('receta_id', body.id).eq('negocio_id', negocioId);
      if (body.composiciones && body.composiciones.length > 0) {
        await supabase.from('receta_composiciones').insert(
          body.composiciones.map((comp: any) => ({ receta_id: body.id, componente_receta_id: comp.receta_id, cantidad_componente: comp.cantidad, negocio_id: negocioId }))
        );
      }
    } else {
      // Clear compositions for simple recipes
      await supabase.from('receta_composiciones').delete().eq('receta_id', body.id).eq('negocio_id', negocioId);
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

// PATCH: actualización liviana (nombre, precio, categoría) sin tocar
// ingredientes ni composiciones. Pensado para el módulo simple de Productos.
export async function PATCH(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const body = await req.json();

    if (!body.id) {
      return NextResponse.json({ error: 'Falta el id del producto' }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    if (typeof body.nombre === 'string' && body.nombre.trim()) {
      updates.nombre = body.nombre.trim();
    }
    if (body.precio_venta !== undefined) {
      const precio = Number(body.precio_venta);
      if (!Number.isFinite(precio) || precio < 0) {
        return NextResponse.json({ error: 'Precio inválido' }, { status: 400 });
      }
      updates.precio_venta = Math.round(precio);
    }
    if (body.categoria_id !== undefined) {
      updates.categoria_id = body.categoria_id || null;
    }
    if (body.mostrar_en_ventas !== undefined) {
      updates.mostrar_en_ventas = !!body.mostrar_en_ventas;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'Nada para actualizar' }, { status: 400 });
    }

    const { error } = await supabase
      .from('recetas')
      .update(updates)
      .eq('id', body.id)
      .eq('negocio_id', negocioId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { id } = await req.json();
    await supabase.from('receta_ingredientes').delete().eq('receta_id', id).eq('negocio_id', negocioId);
    await supabase.from('recetas').delete().eq('id', id).eq('negocio_id', negocioId);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}
