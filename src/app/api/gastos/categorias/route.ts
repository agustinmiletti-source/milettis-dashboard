import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET() {
  const { data } = await supabase
    .from('gastos_categorias')
    .select('*')
    .order('orden');
  return NextResponse.json(data || []);
}

export async function POST(req: NextRequest) {
  const { nombre, emoji } = await req.json();
  const { data: maxOrden } = await supabase
    .from('gastos_categorias')
    .select('orden')
    .order('orden', { ascending: false })
    .limit(1);

  const orden = (maxOrden && maxOrden.length > 0 ? maxOrden[0].orden : 0) + 1;

  const { data, error } = await supabase.from('gastos_categorias').insert({
    nombre,
    emoji: emoji || '📋',
    orden,
  }).select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function DELETE(req: NextRequest) {
  const { id } = await req.json();
  await supabase.from('gastos_mensuales').delete().eq('gasto_categoria_id', id);
  await supabase.from('gastos_categorias').delete().eq('id', id);
  return NextResponse.json({ success: true });
}
