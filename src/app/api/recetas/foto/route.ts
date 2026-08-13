import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { extraerReceta } from '@/lib/receta-ai';

// Lee una foto de una receta con Claude y devuelve lo detectado. No persiste
// (la creación se hace con POST /api/recetas tras la confirmación del usuario).
export async function POST(req: NextRequest) {
  const auth = await requireAuth().catch(() => null);
  if (!auth) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: 'Falta configurar ANTHROPIC_API_KEY en Vercel.' }, { status: 503 });
  }

  let body: { image?: string; mediaType?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }); }
  if (!body.image) return NextResponse.json({ error: 'Subí una foto de la receta' }, { status: 400 });

  try {
    const receta = await extraerReceta({ image: body.image, mediaType: body.mediaType });
    if (!receta) return NextResponse.json({ error: 'No se pudo leer la receta' }, { status: 422 });
    return NextResponse.json(receta);
  } catch (e) {
    console.error('receta foto error', e);
    return NextResponse.json({ error: 'Error al procesar' }, { status: 500 });
  }
}
