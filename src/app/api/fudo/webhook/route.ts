import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase-server';

interface FudoWebhookPayload {
  ticket_id: string;
  timestamp: string;
  total: number;
  items: Array<{
    nombre: string;
    cantidad: number;
    precio_unitario: number;
  }>;
  negocio_id?: number;
}

/**
 * POST /api/fudo/webhook
 * Receives webhook events from FUDO POS
 * Responds immediately, processes in background
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const payload = body as FudoWebhookPayload;

    // Validate required fields
    if (!payload.ticket_id || !payload.timestamp || !payload.total || !payload.items || !payload.negocio_id) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Respond immediately to avoid timeout
    const response = NextResponse.json({ success: true });

    // Process in background without blocking response
    (async () => {
      try {
        const supabase = await createSupabaseServer();
        await supabase.from('ventas_fudo').insert({
          negocio_id: payload.negocio_id,
          fudo_ticket_id: payload.ticket_id,
          fecha_venta: new Date(payload.timestamp).toISOString(),
          monto_total: payload.total,
          items: payload.items,
        });
      } catch (err) {
        console.error('Background insert error:', err);
      }
    })();

    return response;
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }
}
