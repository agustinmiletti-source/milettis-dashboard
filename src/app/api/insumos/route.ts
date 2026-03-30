import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getPrecioUnitario, Insumo } from '@/lib/db';
import { InsumoSchema } from '@/lib/validation';

export async function GET() {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { data: insumos, error } = await supabase
      .from('insumos')
      .select('*, categorias(nombre, emoji)')
      .eq('negocio_id', negocioId)
      .order('nombre');

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const result = (insumos || []).map((i: any) => ({
      ...i,
      categoria_nombre: i.categorias?.nombre || '',
      categoria_emoji: i.categorias?.emoji || '',
      precio_unitario: getPrecioUnitario(i as Insumo),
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
