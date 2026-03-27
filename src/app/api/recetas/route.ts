import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { getPrecioUnitario, Insumo } from '@/lib/db';

export async function GET() {
  const { data: recetas } = await supabase.from('recetas').select('*').order('nombre');
  const { data: allIngredientes } = await supabase.from('receta_ingredientes').select('*');
  const { data: insumos } = await supabase.from('insumos').select('*');

  const insMap = new Map((insumos || []).map(i => [i.id, i]));

  const result = (recetas || []).map(r => {
    const ingredientes = (allIngredientes || [])
      .filter(ri => ri.receta_id === r.id)
      .map(ri => {
        const insumo = insMap.get(ri.insumo_id);
        const precioUnit = insumo ? getPrecioUnitario(insumo as Insumo) : 0;
        const costo = ri.cantidad * precioUnit;
        return { ...ri, insumo_nombre: insumo?.nombre || '', precio_unitario: precioUnit, costo };
      });

    const costoIngredientes = ingredientes.reduce((s, i) => s + i.costo, 0);
    const costoTotal = costoIngredientes + (r.costo_envase || 0) + (r.otros_costos || 0);
    const costoPorUnidad = r.unidades_rinde > 0 ? costoTotal / r.unidades_rinde : costoTotal;
    const ganancia = r.precio_venta ? r.precio_venta - costoPorUnidad : null;
    const margen = r.precio_venta ? (r.precio_venta - costoPorUnidad) / r.precio_venta : null;
    const ingresoDiario = (r.unidades_vendidas_dia || 0) * (r.precio_venta || 0);

    return {
      ...r, ingredientes, costo_ingredientes: costoIngredientes, costo_total: costoTotal,
      costo_por_unidad: costoPorUnidad, ganancia, margen, ingreso_diario: ingresoDiario,
    };
  });

  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  const body = await req.json();

  const { data: receta, error } = await supabase.from('recetas').insert({
    nombre: body.nombre,
    costo_envase: body.costo_envase || 0,
    otros_costos: body.otros_costos || 0,
    precio_venta: body.precio_venta || 0,
    unidades_rinde: body.unidades_rinde || 1,
    unidades_vendidas_dia: body.unidades_vendidas_dia || 0,
  }).select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (body.ingredientes && body.ingredientes.length > 0) {
    await supabase.from('receta_ingredientes').insert(
      body.ingredientes.map((ing: any) => ({
        receta_id: receta!.id,
        insumo_id: ing.insumo_id,
        cantidad: ing.cantidad,
        unidad: ing.unidad,
      }))
    );
  }

  return NextResponse.json({ id: receta!.id });
}

export async function PUT(req: NextRequest) {
  const body = await req.json();

  const { error } = await supabase.from('recetas').update({
    nombre: body.nombre,
    costo_envase: body.costo_envase || 0,
    otros_costos: body.otros_costos || 0,
    precio_venta: body.precio_venta || 0,
    unidades_rinde: body.unidades_rinde || 1,
    unidades_vendidas_dia: body.unidades_vendidas_dia || 0,
  }).eq('id', body.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (body.ingredientes) {
    await supabase.from('receta_ingredientes').delete().eq('receta_id', body.id);
    if (body.ingredientes.length > 0) {
      await supabase.from('receta_ingredientes').insert(
        body.ingredientes.map((ing: any) => ({
          receta_id: body.id,
          insumo_id: ing.insumo_id,
          cantidad: ing.cantidad,
          unidad: ing.unidad,
        }))
      );
    }
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest) {
  const { id } = await req.json();
  await supabase.from('receta_ingredientes').delete().eq('receta_id', id);
  await supabase.from('recetas').delete().eq('id', id);
  return NextResponse.json({ success: true });
}
