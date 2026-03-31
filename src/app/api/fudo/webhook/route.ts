import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase-server';

// Webhook payload structure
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
 * Stores sales in ventas_fudo table for later synchronization
 */
export async function POST(req: NextRequest) {
  try {
    // Parse webhook payload
    const body = await req.json();
    const payload = body as FudoWebhookPayload;

    // Validate required fields
    if (!payload.ticket_id || !payload.timestamp || !payload.total || !payload.items || !payload.negocio_id) {
      return NextResponse.json(
        { error: 'Missing required fields: ticket_id, timestamp, total, items, negocio_id' },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServer();

    // Verify that negocio_id exists
    const { data: negocio } = await supabase
      .from('negocios')
      .select('id')
      .eq('id', payload.negocio_id)
      .single();

    if (!negocio) {
      return NextResponse.json(
        { error: 'Invalid negocio_id' },
        { status: 400 }
      );
    }

    // Check for duplicate (idempotency)
    const { data: existing } = await supabase
      .from('ventas_fudo')
      .select('id')
      .eq('negocio_id', payload.negocio_id)
      .eq('fudo_ticket_id', payload.ticket_id)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ success: true, duplicate: true });
    }

    // Insert the sale
    const { error } = await supabase
      .from('ventas_fudo')
      .insert({
        negocio_id: payload.negocio_id,
        fudo_ticket_id: payload.ticket_id,
        fecha_venta: new Date(payload.timestamp).toISOString(),
        monto_total: payload.total,
        items: payload.items,
      });

    if (error) {
      console.error('Error inserting FUDO sale:', error);
      return NextResponse.json(
        { error: 'Failed to store sale', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json(
      { error: 'Webhook processing failed', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
