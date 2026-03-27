import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { getPrecioUnitario, Insumo } from '@/lib/db';

export async function GET() {
  const { data: mezclas } = await supabase.from('mezclas').select('*');
  const { data: componentes } = await supabase.from('mezcla_componentes').select('*');
  const { data: insumos } = await supabase.from('insumos').select('*');

  const insMap = new Map((insumos || []).map(i => [i.id, i]));

  const enrichedComp = (componentes || []).map(mc => {
    const insumo = insMap.get(mc.insumo_id);
    return {
      ...mc,
      insumo_nombre: insumo?.nombre || '',
      precio_por_g: insumo ? getPrecioUnitario(insumo as Insumo) : 0,
    };
  });

  return NextResponse.json({ mezclas: mezclas || [], componentes: enrichedComp });
}

export async function POST(req: NextRequest) {
  const { nombre, componentes } = await req.json();

  // Find "Mezclas y Bases" category
  const { data: catMezcla } = await supabase
    .from('categorias')
    .select('id')
    .eq('nombre', 'Mezclas y Bases')
    .single();

  // Create linked insumo
  const { data: insumo } = await supabase.from('insumos').insert({
    categoria_id: catMezcla?.id || 0,
    nombre,
    presentacion: 'Por kg (mezcla)',
    cantidad: 1,
    unidad: 'kg',
    precio_presentacion: 0,
    proveedor: '',
    notas: '',
    es_mezcla: true,
    updated_at: new Date().toISOString(),
  }).select().single();

  // Create mezcla
  const { data: mezcla } = await supabase.from('mezclas').insert({
    nombre,
    insumo_id: insumo!.id,
  }).select().single();

  // Add components
  if (componentes && componentes.length > 0) {
    await supabase.from('mezcla_componentes').insert(
      componentes.map((c: any) => ({
        mezcla_id: mezcla!.id,
        insumo_id: c.insumo_id,
        gramos: c.gramos,
      }))
    );
  }

  // Update cost
  await updateMezclaCost(mezcla!.id, insumo!.id);

  return NextResponse.json({ mezclaId: mezcla!.id, insumoId: insumo!.id });
}

export async function PUT(req: NextRequest) {
  const { id, nombre, componentes } = await req.json();

  const { data: mezcla } = await supabase.from('mezclas').select('*').eq('id', id).single();
  if (!mezcla) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Update mezcla name
  await supabase.from('mezclas').update({ nombre }).eq('id', id);

  // Update linked insumo name
  await supabase.from('insumos').update({ nombre }).eq('id', mezcla.insumo_id);

  // Replace components
  await supabase.from('mezcla_componentes').delete().eq('mezcla_id', id);
  if (componentes && componentes.length > 0) {
    await supabase.from('mezcla_componentes').insert(
      componentes.map((c: any) => ({
        mezcla_id: id,
        insumo_id: c.insumo_id,
        gramos: c.gramos,
      }))
    );
  }

  await updateMezclaCost(id, mezcla.insumo_id);
  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest) {
  const { id } = await req.json();

  const { data: mezcla } = await supabase.from('mezclas').select('*').eq('id', id).single();

  // Delete components (cascade should handle this, but just in case)
  await supabase.from('mezcla_componentes').delete().eq('mezcla_id', id);
  await supabase.from('mezclas').delete().eq('id', id);

  // Delete linked insumo
  if (mezcla) {
    await supabase.from('insumos').delete().eq('id', mezcla.insumo_id);
  }

  return NextResponse.json({ success: true });
}

async function updateMezclaCost(mezclaId: number, insumoId: number) {
  const { data: comps } = await supabase.from('mezcla_componentes').select('*').eq('mezcla_id', mezclaId);
  const insumoIds = (comps || []).map(c => c.insumo_id);

  if (insumoIds.length === 0) return;

  const { data: insumos } = await supabase.from('insumos').select('*').in('id', insumoIds);
  const insMap = new Map((insumos || []).map(i => [i.id, i]));

  let totalG = 0, totalCosto = 0;
  for (const c of comps || []) {
    const ins = insMap.get(c.insumo_id);
    if (!ins) continue;
    totalG += c.gramos;
    totalCosto += c.gramos * getPrecioUnitario(ins as Insumo);
  }

  const costoPorG = totalG > 0 ? totalCosto / totalG : 0;
  await supabase.from('insumos').update({ precio_presentacion: costoPorG }).eq('id', insumoId);
}
