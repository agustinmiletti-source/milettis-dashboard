import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

// Lee una foto de ticket/comprobante (o un texto) con Claude y extrae los datos
// del gasto. NO carga nada: devuelve lo detectado para que el usuario confirme.
export async function POST(req: NextRequest) {
  try {
    await requireAuth(); // solo usuarios logueados
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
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

  const hoy = new Date().toISOString().slice(0, 10);
  const model = process.env.ANTHROPIC_MODEL || 'claude-opus-4-8';

  const system =
    'Sos un asistente que extrae datos de comprobantes de gastos de una cafetería en Argentina. ' +
    'Devolvés SIEMPRE el JSON pedido. Montos en pesos argentinos como número entero (sin símbolos ni puntos de miles). ' +
    `Si no ves la fecha en el comprobante, usá ${hoy}. ` +
    'El "tipo" es la categoría del gasto (ej: Verdulería, Carnicería, Panadería, Lácteos, Almacén, Luz, Gas, Alquiler, Sueldos, Servicios, Limpieza, Envases, Mercadería). ' +
    'Elegí el tipo más adecuado según el comercio o el detalle.';

  const content: unknown[] = [];
  if (body.image) {
    const data = body.image.includes(',') ? body.image.split(',')[1] : body.image;
    content.push({
      type: 'image',
      source: { type: 'base64', media_type: body.mediaType || 'image/jpeg', data },
    });
  }
  content.push({
    type: 'text',
    text:
      (body.texto?.trim() ? `Texto del gasto: "${body.texto.trim()}". ` : '') +
      'Extraé el gasto de este comprobante/mensaje. Devolvé el JSON con: monto, fecha (YYYY-MM-DD), comercio, tipo y descripcion (breve). Indicá tu confianza.',
  });

  const payload = {
    model,
    max_tokens: 1024,
    system,
    messages: [{ role: 'user', content }],
    output_config: {
      format: {
        type: 'json_schema',
        schema: {
          type: 'object',
          properties: {
            monto: { type: 'integer' },
            fecha: { type: 'string' },
            comercio: { type: 'string' },
            tipo: { type: 'string' },
            descripcion: { type: 'string' },
            confianza: { type: 'string', enum: ['alta', 'media', 'baja'] },
          },
          required: ['monto', 'fecha', 'comercio', 'tipo', 'descripcion', 'confianza'],
          additionalProperties: false,
        },
      },
    },
  };

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error('Anthropic error', res.status, errText);
      return NextResponse.json({ error: 'La IA no pudo procesar el comprobante' }, { status: 502 });
    }

    const data = await res.json();
    if (data.stop_reason === 'refusal') {
      return NextResponse.json({ error: 'La IA no pudo leer este comprobante' }, { status: 422 });
    }
    const textBlock = (data.content || []).find((b: { type: string }) => b.type === 'text');
    if (!textBlock?.text) {
      return NextResponse.json({ error: 'No se pudo extraer el gasto' }, { status: 422 });
    }

    let parsed;
    try {
      parsed = JSON.parse(textBlock.text);
    } catch {
      return NextResponse.json({ error: 'Respuesta de la IA no válida' }, { status: 422 });
    }

    return NextResponse.json({
      monto: Math.max(0, Math.round(Number(parsed.monto) || 0)),
      fecha: /^\d{4}-\d{2}-\d{2}$/.test(parsed.fecha) ? parsed.fecha : hoy,
      comercio: String(parsed.comercio || ''),
      tipo: String(parsed.tipo || 'Varios'),
      descripcion: String(parsed.descripcion || ''),
      confianza: parsed.confianza || 'media',
    });
  } catch (e) {
    console.error('foto route error', e);
    return NextResponse.json({ error: 'Error al procesar' }, { status: 500 });
  }
}
