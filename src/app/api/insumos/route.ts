import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getPrecioUnitario, Insumo } from '@/lib/db';
import { InsumoSchema } from '@/lib/validation';
import { recalcularMezclas } from '@/lib/mezclas-recalculo';

export async function GET() {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { data: insumos, error } = await supabase
      .from('insumos')
      .select('*, categorias(nombre, emoji)')
      .eq('negocio_id', negocioId)
      .order('nombre');

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Rinde de cada masa base: la suma de gramos de sus componentes. La UI lo
    // muestra al elegir la masa en una receta, para no cargar gramos a ciegas.
    const [{ data: mezclasFilas }, { data: componentesFilas }] = await Promise.all([
      supabase.from('mezclas').select('id, insumo_id').eq('negocio_id', negocioId),
      supabase.from('mezcla_componentes').select('mezcla_id, gramos').eq('negocio_id', negocioId),
    ]);

    const gramosPorMezcla = new Map<number, number>();
    for (const componente of componentesFilas || []) {
      const gramos = Number((componente as any).gramos);
      if (!Number.isFinite(gramos) || gramos <= 0) continue;
      const clave = Number((componente as any).mezcla_id);
      gramosPorMezcla.set(clave, (gramosPorMezcla.get(clave) || 0) + gramos);
    }

    const gramosPorInsumo = new Map<number, number>();
    for (const mezcla of mezclasFilas || []) {
      const gramos = gramosPorMezcla.get(Number((mezcla as any).id));
      if (gramos) gramosPorInsumo.set(Number((mezcla as any).insumo_id), gramos);
    }

    const result = (insumos || []).map((i: any) => ({
      ...i,
      categoria_nombre: i.categorias?.nombre || '',
      categoria_emoji: i.categorias?.emoji || '',
      precio_unitario: getPrecioUnitario(i as Insumo),
      gramos_totales: gramosPorInsumo.get(Number(i.id)) ?? null,
      categorias: undefined,
    })).sort((a: any, b: any) => a.categoria_nombre.localeCompare(b.categoria_nombre) || a.nombre.localeCompare(b.nombre));

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const body = await req.json();

    // Validación con Zod
    const validation = InsumoSchema.safeParse(body);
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

    const { data, error } = await supabase.from('insumos').insert({
      categoria_id: body.categoria_id, nombre: body.nombre,
      presentacion: body.presentacion || '', cantidad: body.cantidad || 1,
      unidad: body.unidad || 'g', precio_presentacion: body.precio_presentacion || 0,
      proveedor: body.proveedor || '', notas: body.notas || '',
      es_mezcla: false, updated_at: new Date().toISOString(),
      negocio_id: negocioId,
    }).select().single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ id: data.id });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const body = await req.json();

    // Validación con Zod (sin el id)
    const { id, ...dataToValidate } = body;
    const validation = InsumoSchema.safeParse(dataToValidate);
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

    const { data: old } = await supabase.from('insumos').select('*').eq('id', body.id).eq('negocio_id', negocioId).single();
    if (!old) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    if (old.precio_presentacion !== body.precio_presentacion) {
      await supabase.from('precio_historial').insert({
        insumo_id: body.id, precio_anterior: old.precio_presentacion,
        precio_nuevo: body.precio_presentacion, fecha: new Date().toISOString(),
        negocio_id: negocioId,
      });
    }

    const { error } = await supabase.from('insumos').update({
      nombre: body.nombre, categoria_id: body.categoria_id, presentacion: body.presentacion,
      cantidad: body.cantidad, unidad: body.unidad, precio_presentacion: body.precio_presentacion,
      proveedor: body.proveedor || '', notas: body.notas || '', updated_at: new Date().toISOString(),
    }).eq('id', body.id).eq('negocio_id', negocioId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Cambió el precio de una materia prima: las masas base que la usan tienen
    // que reflejarlo. Si el insumo editado ES una masa base, su precio lo manda
    // el recálculo, así que no se pisa lo que acaba de guardar el usuario.
    if (!old.es_mezcla) {
      await recalcularMezclas(supabase, negocioId).catch(() => null);
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { id } = await req.json();
    const { error } = await supabase.from('insumos').delete().eq('id', id).eq('negocio_id', negocioId);
    if (error) {
      // Detectar si es una restricción de clave foránea
      if (error.message.includes('foreign key')) {
        return NextResponse.json({
          error: 'No se puede eliminar este insumo porque está siendo usado en recetas. Elimina primero las recetas que lo usan.'
        }, { status: 400 });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}
