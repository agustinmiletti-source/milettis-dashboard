import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { extraerGasto } from '@/lib/gasto-ai';

// Lee una foto de ticket/comprobante (o un texto) con Claude y extrae los datos
// del gasto. NO carga nada: devuelve lo detectado para que el usuario confirme.
export async function POST(req: NextRequest) {
  try {
    await requireAuth(); // solo usuarios logueados
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: 'Falta configurar ANTHROPIC_API_KEY en Vercel.' },
      { status: 500 },
    );
  }

  let body: { image?: string; mediaType?: string; texto?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Body inválido' }, { status: 400 });
  }

  if (!body.image && !body.texto?.trim()) {
    return NextResponse.json({ error: 'Mandá una foto o un texto' }, { status: 400 });
  }

  try {
    const gasto = await extraerGasto({ image: body.image, mediaType: body.mediaType, texto: body.texto });
    if (!gasto) {
      return NextResponse.json({ error: 'La IA no pudo leer el comprobante' }, { status: 422 });
    }
    return NextResponse.json(gasto);
  } catch (e) {
    console.error('foto route error', e);
    return NextResponse.json({ error: 'Error al procesar' }, { status: 500 });
  }
}
