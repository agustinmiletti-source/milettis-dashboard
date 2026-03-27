import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

export async function GET() {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { data, error } = await supabase
      .from('categorias')
      .select('*')
      .eq('negocio_id', negocioId)
      .order('nombre');

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}
