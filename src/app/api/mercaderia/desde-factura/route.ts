import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { aplicarMercaderiaItems } from '@/lib/mercaderia-apply';

// Aplica a Mercadería los renglones confirmados de una factura leída por IA.
// Solo el dueño (requireAuth), pantalla sensible.
export async function POST(req: NextRequest) {
  const auth = await requireAuth().catch(() => null);
  if (!auth) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  const { supabase, negocioId } = auth;

  let body: { items?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }); }

  const items = Array.isArray(body.items) ? body.items : [];
  const res = await aplicarMercaderiaItems(supabase, negocioId, items);
  return NextResponse.json(res);
}
