import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

// Avisos de reposición que marcó la cocina (KDS). Ver docs/reposicion-kds.md.
export async function GET() {
  try {
    const { supabase } = await requireAuth();
    const { data } = await supabase
      .from('reposicion_avisos')
      .select('*')
      .eq('estado', 'pendiente')
      .order('created_at', { ascending: false });
    return NextResponse.json({ avisos: data || [] });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

// Marcar un aviso como comprado (lo resuelve para todos, también en la cocina).
export async function POST(req: NextRequest) {
  try {
    const { supabase } = await requireAuth();
    const body = await req.json().catch(() => ({}));
    if (!body.id) return NextResponse.json({ error: 'Falta id' }, { status: 400 });
    const { error } = await supabase
      .from('reposicion_avisos')
      .update({ estado: 'comprado', resuelto_at: new Date().toISOString() })
      .eq('id', body.id);
    if (error) return NextResponse.json({ error: 'No se pudo actualizar' }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}
