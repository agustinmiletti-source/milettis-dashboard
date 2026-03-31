import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase-server';
import { z } from 'zod';

// Zod schema for FUDO webhook payload
const FudoWebhookSchema = z.object({
  ticket_id: z.string(),
  timestamp: z.string().datetime(),
  total: z.number().int().positive(),
  items: z.array(z.object({
    nombre: z.string(),
    cantidad: z.number().int().positive(),
    precio_unitario: z.number().int().positive(),
  })),
  negocio_id: z.number().int().optional(),
});

type FudoWebhookPayload = z.infer<typeof FudoWebhookSchema>;

/**
 * POST /api/fudo/webhook
 * Receives webhook events from FUDO POS
 * Stores sales in ventas_fudo table for later synchronization
 */
export async function POST(req: NextRequest) {
  try {
    // Parse and validate webhook payload
    const body = await req.json();
    const payload = FudoWebhookSchema.parse(body);

    // Get auth context (webhook may not have auth, so we get it from headers if available)
    // For now, we require the negocio_id to be in the payload
    if (!payload.negocio_id) {
      return NextResponse.json(
        { error: 'negocio_id is required in webhook payload' },
        { status: 400 }
      );
    }

    const supabase = createSupabaseServer(req);

    // Verify that negocio_id exists (optional security check)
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
      // Already recorded, return success for idempotency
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

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid webhook payload', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Webhook processing failed' },
      { status: 500 }
    );
  }
}
