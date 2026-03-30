import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getPrecioUnitario, Insumo } from '@/lib/db';
import { MezclaSchema } from '@/lib/validation';

export async function GET() {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { data: mezclas } = await supabase.from('mezclas').select('*').eq('negocio_id', negocioId);
    const { data: componentes } = await supabase.from('mezcla_componentes').select('*').eq('negocio_id', negocioId);
    const { data: insumos } = await supabase.from('insumos').select('*').eq('negocio_id', negocioId);

    const insMap = new Map((insumos || []).map(i => [i.id, i]));
    const enrichedComp = (componentes || []).map(mc => {
      const insumo = insMap.get(mc.insumo_id);
      return { ...mc, insumo_nombre: insumo?.nombre || '', precio_por_g: insumo ? getPrecioUnitario(insumo as Insumo) : 0 };
    });
    return NextResponse.json({ mezclas: mezclas || [], componentes: enrichedComp });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { nombre, componentes } = await req.json();

    const { data: catMezcla } = await supabase.from('categorias').select('id').eq('nombre', 'Mezclas y Bases').eq('negocio_id', negocioId).single();

    const { data: insumo } = await supabase.from('insumos').insert({
      categoria_id: catMezcla?.id || 0, nombre, presentacion: 'Por kg (mezcla)',
      cantidad: 1, unidad: 'kg', precio_presentacion: 0, proveedor: '', notas: '',
      es_mezcla: true, updated_at: new Date().toISOString(), negocio_id: negocioId,
    }).select().single();

    const { data: mezcla } = await supabase.from('mezclas').insert({ nombre, insumo_id: insumo!.id, negocio_id: negocioId }).select().single();

    if (componentes?.length > 0) {
      await supabase.from('mezcla_componentes').insert(
        componentes.map((c: any) => ({ mezcla_id: mezcla!.id, insumo_id: c.insumo_id, gramos: c.gramos, negocio_id: negocioId }))
      );
    }
    await updateMezclaCost(supabase, negocioId, mezcla!.id, insumo!.id);
    return NextResponse.json({ mezclaId: mezcla!.id, insumoId: insumo!.id });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { id, nombre, componentes } = await req.json();
    const { data: mezcla } = await supabase.from('mezclas').select('*').eq('id', id).eq('negocio_id', negocioId).single();
    if (!mezcla) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    await supabase.from('mezclas').update({ nombre }).eq('id', id).eq('negocio_id', negocioId);
    await supabase.from('insumos').update({ nombre }).eq('id', mezcla.insumo_id).eq('negocio_id', negocioId);
    await supabase.from('mezcla_componentes').delete().eq('mezcla_id', id).eq('negocio_id', negocioId);
    if (componentes?.length > 0) {
      await supabase.from('mezcla_componentes').insert(
        componentes.map((c: any) => ({ mezcla_id: id, insumo_id: c.insumo_id, gramos: c.gramos, negocio_id: negocioId }))
      );
    }
    await updateMezclaCost(supabase, negocioId, id, mezcla.insumo_id);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { id } = await req.json();
    const { data: mezcla } = await supabase.from('mezclas').select('*').eq('id', id).eq('negocio_id', negocioId).single();
    await supabase.from('mezcla_componentes').delete().eq('mezcla_id', id).eq('negocio_id', negocioId);
    await supabase.from('mezclas').delete().eq('id', id).eq('negocio_id', negocioId);
    if (mezcla) await supabase.from('insumos').delete().eq('id', mezcla.insumo_id).eq('negocio_id', negocioId);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

async function updateMezclaCost(supabase: any, negocioId: number, mezclaId: number, insumoId: number) {
  const { data: comps } = await supabase.from('mezcla_componentes').select('*').eq('mezcla_id', mezclaId).eq('negocio_id', negocioId);
  const insumoIds = (comps || []).map((c: any) => c.insumo_id);
  if (insumoIds.length === 0) return;
  const { data: insumos } = await supabase.from('insumos').select('*').in('id', insumoIds);
  const insMap = new Map((insumos || []).map((i: any) => [i.id, i]));
  let totalG = 0, totalCosto = 0;
  for (const c of comps || []) {
    const ins = insMap.get(c.insumo_id);
    if (!ins) continue;
    totalG += c.gramos;
    totalCosto += c.gramos * getPrecioUnitario(ins as Insumo);
  }
  const costoPorG = totalG > 0 ? totalCosto / totalG : 0;
  await supabase.from('insumos').update({ precio_presentacion: costoPorG }).eq('id', insumoId).eq('negocio_id', negocioId);
}
