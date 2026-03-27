import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { getPrecioUnitario, Insumo } from '@/lib/db';

export async function GET() {
  const { data: insumos, error } = await supabase
    .from('insumos')
    .select('*, categorias(nombre, emoji)')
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
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { data, error } = await supabase.from('insumos').insert({
    categoria_id: body.categoria_id,
    nombre: body.nombre,
    presentacion: body.presentacion || '',
    cantidad: body.cantidad || 1,
    unidad: body.unidad || 'g',
    precio_presentacion: body.precio_presentacion || 0,
    proveedor: body.proveedor || '',
    notas: body.notas || '',
    es_mezcla: false,
    updated_at: new Date().toISOString(),
  }).select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ id: data.id });
}

export async function PUT(req: NextRequest) {
  const body = await req.json();

  // Get old insumo for price history
  const { data: old } = await supabase.from('insumos').select('*').eq('id', body.id).single();
  if (!old) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Track price changes
  if (old.precio_presentacion !== body.precio_presentacion) {
    await supabase.from('precio_historial').insert({
      insumo_id: body.id,
      precio_anterior: old.precio_presentacion,
      precio_nuevo: body.precio_presentacion,
      fecha: new Date().toISOString(),
    });
  }

  const { error } = await supabase.from('insumos').update({
    nombre: body.nombre,
    categoria_id: body.categoria_id,
    presentacion: body.presentacion,
    cantidad: body.cantidad,
    unidad: body.unidad,
    precio_presentacion: body.precio_presentacion,
    proveedor: body.proveedor || '',
    notas: body.notas || '',
    updated_at: new Date().toISOString(),
  }).eq('id', body.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest) {
  const { id } = await req.json();
  const { error } = await supabase.from('insumos').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
