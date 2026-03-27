import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

export async function GET() {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { data } = await supabase.from('ingresos_categorias').select('*').eq('negocio_id', negocioId).order('orden');
    return NextResponse.json(data || []);
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { nombre, emoji } = await req.json();
    const { data: maxOrden } = await supabase.from('ingresos_categorias').select('orden').eq('negocio_id', negocioId).order('orden', { ascending: false }).limit(1);
    const orden = (maxOrden?.length ? maxOrden[0].orden : 0) + 1;
    const { data, error } = await supabase.from('ingresos_categorias').insert({ nombre, emoji: emoji || '📋', orden, negocio_id: negocioId }).select().single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { id } = await req.json();
    await supabase.from('ingresos_mensuales').delete().eq('ingreso_categoria_id', id).eq('negocio_id', negocioId);
    await supabase.from('ingresos_categorias').delete().eq('id', id).eq('negocio_id', negocioId);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}
