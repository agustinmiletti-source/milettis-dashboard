import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getPrecioUnitario, Insumo } from '@/lib/db';
import { RecetaSchema } from '@/lib/validation';

export async function GET() {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { data: recetas } = await supabase.from('recetas').select('*').eq('negocio_id', negocioId).order('nombre');
    const { data: allIngredientes } = await supabase.from('receta_ingredientes').select('*').eq('negocio_id', negocioId);
    const { data: insumos } = await supabase.from('insumos').select('*').eq('negocio_id', negocioId);

    const insMap = new Map((insumos || []).map(i => [i.id, i]));
    const result = (recetas || []).map(r => {
      const ingredientes = (allIngredientes || []).filter(ri => ri.receta_id === r.id).map(ri => {
        const insumo = insMap.get(ri.insumo_id);
        const precioUnit = insumo ? getPrecioUnitario(insumo as Insumo) : 0;
        return { ...ri, insumo_nombre: insumo?.nombre || '', precio_unitario: precioUnit, costo: ri.cantidad * precioUnit };
      });
      const costoIngredientes = ingredientes.reduce((s, i) => s + i.costo, 0);
      const costoTotal = costoIngredientes + (r.costo_envase || 0) + (r.otros_costos || 0);
      const costoPorUnidad = r.unidades_rinde > 0 ? costoTotal / r.unidades_rinde : costoTotal;
      const ganancia = r.precio_venta ? r.precio_venta - costoPorUnidad : null;
      const margen = r.precio_venta ? (r.precio_venta - costoPorUnidad) / r.precio_venta : null;
      const ingresoDiario = (r.unidades_vendidas_dia || 0) * (r.precio_venta || 0);
      return { ...r, ingredientes, costo_ingredientes: costoIngredientes, costo_total: costoTotal, costo_por_unidad: costoPorUnidad, ganancia, margen, ingreso_diario: ingresoDiario };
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
    const { data: receta, error } = await supabase.from('recetas').insert({
      nombre: body.nombre, costo_envase: body.costo_envase || 0, otros_costos: body.otros_costos || 0,
      precio_venta: body.precio_venta || 0, unidades_rinde: body.unidades_rinde || 1,
      unidades_vendidas_dia: body.unidades_vendidas_dia || 0, negocio_id: negocioId,
    }).select().single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (body.ingredientes?.length > 0) {
      await supabase.from('receta_ingredientes').insert(
        body.ingredientes.map((ing: any) => ({ receta_id: receta!.id, insumo_id: ing.insumo_id, cantidad: ing.cantidad, unidad: ing.unidad, negocio_id: negocioId }))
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
      nombre: body.nombre, costo_envase: body.costo_envase || 0, otros_costos: body.otros_costos || 0,
      precio_venta: body.precio_venta || 0, unidades_rinde: body.unidades_rinde || 1,
      unidades_vendidas_dia: body.unidades_vendidas_dia || 0,
    }).eq('id', body.id).eq('negocio_id', negocioId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (body.ingredientes) {
      await supabase.from('receta_ingredientes').delete().eq('receta_id', body.id).eq('negocio_id', negocioId);
      if (body.ingredientes.length > 0) {
        await supabase.from('receta_ingredientes').insert(
          body.ingredientes.map((ing: any) => ({ receta_id: body.id, insumo_id: ing.insumo_id, cantidad: ing.cantidad, unidad: ing.unidad, negocio_id: negocioId }))
        );
      }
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
    await supabase.from('receta_ingredientes').delete().eq('receta_id', id).eq('negocio_id', negocioId);
    await supabase.from('recetas').delete().eq('id', id).eq('negocio_id', negocioId);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}
