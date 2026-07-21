import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { verifySignature, parseGasto, sendWhatsAppText, isAllowed, getMediaBase64 } from '@/lib/whatsapp';
import { extraerGasto } from '@/lib/gasto-ai';

type Admin = ReturnType<typeof createSupabaseAdmin>;

// Busca o crea la categoría por nombre y guarda el gasto con su fecha.
async function cargarGasto(
  admin: Admin,
  negocioId: number,
  g: { tipo: string; monto: number; fecha: string },
  notas: string,
): Promise<void> {
  let categoriaId: number | null = null;
  const { data: existentes } = await admin
    .from('gastos_categorias')
    .select('id')
    .eq('negocio_id', negocioId)
    .ilike('nombre', g.tipo)
    .limit(1);
  if (existentes && existentes.length) {
    categoriaId = existentes[0].id;
  } else {
    const { data: maxOrden } = await admin
      .from('gastos_categorias')
      .select('orden')
      .eq('negocio_id', negocioId)
      .order('orden', { ascending: false })
      .limit(1);
    const orden = (maxOrden?.[0]?.orden || 0) + 1;
    const { data: creada } = await admin
      .from('gastos_categorias')
      .insert({ nombre: g.tipo, emoji: '📋', orden, negocio_id: negocioId })
      .select('id')
      .single();
    categoriaId = creada?.id ?? null;
  }

  await admin.from('gastos_mensuales').insert({
    negocio_id: negocioId,
    mes: g.fecha.substring(0, 7),
    fecha: g.fecha,
    gasto_categoria_id: categoriaId,
    monto: g.monto,
    notas,
  });
}

// GET: handshake de verificación del webhook (Meta lo llama una vez al configurarlo).
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');
  if (mode === 'subscribe' && token && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(challenge || '', { status: 200 });
  }
  return new NextResponse('Forbidden', { status: 403 });
}

// POST: mensajes entrantes. Interpreta el gasto (texto o foto de factura) y lo carga en OPS.
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const appSecret = process.env.WHATSAPP_APP_SECRET || '';
  if (appSecret && !verifySignature(raw, req.headers.get('x-hub-signature-256'), appSecret)) {
    return new NextResponse('Invalid signature', { status: 401 });
  }

  let body: any;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ ok: true }); }

  try {
    const admin = createSupabaseAdmin();

    // Negocio (single-business): por env o el primero de la tabla.
    let negocioId = Number(process.env.WHATSAPP_NEGOCIO_ID) || 0;
    if (!negocioId) {
      const { data } = await admin.from('negocios').select('id').order('id').limit(1).maybeSingle();
      negocioId = data?.id ? Number(data.id) : 0;
    }

    const messages = body?.entry?.[0]?.changes?.[0]?.value?.messages || [];
    for (const msg of messages) {
      const from: string = msg.from;

      // --- Foto de factura/ticket → se lee con IA ---
      if (msg.type === 'image') {
        if (!isAllowed(from)) {
          await sendWhatsAppText(from, 'Tu número no está autorizado para cargar gastos.');
          continue;
        }
        const media = await getMediaBase64(msg.image?.id);
        if (!media) {
          await sendWhatsAppText(from, 'No pude descargar la foto. Probá enviarla de nuevo.');
          continue;
        }
        let extra;
        try {
          extra = await extraerGasto({ image: media.base64, mediaType: media.mediaType, texto: msg.image?.caption || '' });
        } catch {
          await sendWhatsAppText(from, 'La lectura por IA no está configurada todavía. Escribí: *gasto <tipo> <monto>*.');
          continue;
        }
        if (!extra || extra.monto <= 0) {
          await sendWhatsAppText(from, 'No pude leer el gasto de la foto. Probá con una más clara o escribí: *gasto <tipo> <monto>*.');
          continue;
        }
        if (negocioId) {
          await cargarGasto(admin, negocioId, extra, `WhatsApp foto ${from}${extra.comercio ? ` · ${extra.comercio}` : ''}`);
        }
        await sendWhatsAppText(
          from,
          `✅ Cargado de la foto: $${extra.monto.toLocaleString('es-AR')} en "${extra.tipo}" (${extra.fecha}). Si algo está mal, editalo en OPS.`,
        );
        continue;
      }

      // --- Texto ---
      if (msg.type !== 'text') continue;
      const text: string = msg.text?.body || '';

      // Solo se interpretan como gasto los mensajes que empiezan con "gasto".
      // Cualquier otro mensaje (charla normal, pedidos, etc.) se ignora en silencio.
      const trigger = text.trim().match(/^\/?gastos?\b[\s:,.\-]*(.*)$/i);
      if (!trigger) continue;

      if (!isAllowed(from)) {
        await sendWhatsAppText(from, 'Tu número no está autorizado para cargar gastos.');
        continue;
      }

      const cuerpo = (trigger[1] || '').trim();
      const g = parseGasto(cuerpo);
      if (!g) {
        await sendWhatsAppText(from, 'Escribí: *gasto <tipo> <monto>*. Ej: "gasto verdulería 3000". O mandá una foto de la factura.');
        continue;
      }

      if (negocioId) {
        await cargarGasto(admin, negocioId, g, `WhatsApp ${from}`);
      }

      await sendWhatsAppText(
        from,
        `✅ Cargado: $${g.monto.toLocaleString('es-AR')} en "${g.tipo}" (${g.fecha}). Si algo está mal, editalo en OPS.`,
      );
    }
  } catch (e) {
    console.error('whatsapp webhook error', e);
  }

  // Siempre 200 para que Meta no reintente en loop.
  return NextResponse.json({ ok: true });
}
