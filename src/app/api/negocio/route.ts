import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

export async function GET() {
  try {
    const { supabase, negocioId, role } = await requireAuth();
    const { data } = await supabase.from('negocios').select('id, nombre').eq('id', negocioId).single();
    return NextResponse.json({ ...(data || { id: negocioId, nombre: 'Mi Negocio' }), role });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { nombre } = await req.json();
    if (!nombre?.trim()) return NextResponse.json({ error: 'Nombre requerido' }, { status: 400 });
    const { error } = await supabase.from('negocios').update({ nombre: nombre.trim() }).eq('id', negocioId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}
