import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { verifySignature, parseGasto, sendWhatsAppText, isAllowed } from '@/lib/whatsapp';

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

// POST: mensajes entrantes. Interpreta el gasto y lo carga en OPS.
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
      if (msg.type !== 'text') continue;
      const from: string = msg.from;
      const text: string = msg.text?.body || '';

      // Solo se interpretan como gasto los mensajes que empiezan con "gasto".
      // Cualquier otro mensaje (charla normal, pedidos, etc.) se ignora en silencio.
      const trigger = text.trim().match(/^\/?gastos?\b[\s:,.\-]*(.*)$/is);
      if (!trigger) continue;

      if (!isAllowed(from)) {
        await sendWhatsAppText(from, 'Tu número no está autorizado para cargar gastos.');
        continue;
      }

      const cuerpo = (trigger[1] || '').trim();
      const g = parseGasto(cuerpo);
      if (!g) {
        await sendWhatsAppText(from, 'Escribí: *gasto <tipo> <monto>*. Ej: "gasto verdulería 3000".');
        continue;
      }

      if (negocioId) {
        // Buscar o crear la categoría por nombre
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
          notas: `WhatsApp ${from}`,
        });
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
