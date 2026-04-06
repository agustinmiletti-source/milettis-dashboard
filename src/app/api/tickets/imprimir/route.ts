import { requireAuth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const body = await req.json();
    const { ticket_id, impresora_id } = body;

    if (!ticket_id || !impresora_id) {
      return NextResponse.json(
        { error: 'ticket_id e impresora_id son requeridos' },
        { status: 400 }
      );
    }

    // Get ticket details
    const { data: ticket, error: ticketError } = await supabase
      .from('tickets_impresion')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('id', ticket_id)
      .single();

    if (ticketError || !ticket) {
      return NextResponse.json({ error: 'Ticket no encontrado' }, { status: 404 });
    }

    // Get impresora details
    const { data: impresora, error: impError } = await supabase
      .from('impresoras_config')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('id', impresora_id)
      .single();

    if (impError || !impresora) {
      return NextResponse.json({ error: 'Impresora no encontrada' }, { status: 404 });
    }

    if (!impresora.activa) {
      return NextResponse.json({ error: 'Impresora no está activa' }, { status: 400 });
    }

    // TODO: Implement actual printing logic
    // For now, just update the ticket status as if it was printed
    // In production, this would:
    // 1. Convert HTML to ESCPOS commands
    // 2. Send to USB/Network printer
    // 3. Handle retries on failure

    // Simulated print (in production, would call ESCPOSConverter)
    let success = true;
    let error_log = null;

    try {
      // Future: await htmlToESCPOS(ticket.contenido_html);
      // Future: await sendToUSBPrinter(escposCommands, impresora.puerto_usb);
      success = true;
    } catch (printError: any) {
      success = false;
      error_log = printError.message;
    }

    // Update ticket status
    const { error: updateError } = await supabase
      .from('tickets_impresion')
      .update({
        estatus: success ? 'impreso' : 'error',
        impresora_id: impresora_id,
        intentos: (ticket.intentos || 0) + 1,
        error_log: error_log || null,
        fecha_impresion: new Date().toISOString(),
      })
      .eq('negocio_id', negocioId)
      .eq('id', ticket_id);

    if (updateError) throw updateError;

    return NextResponse.json({
      success,
      ticket_id,
      impresora_id,
      estatus: success ? 'impreso' : 'error',
      message: success
        ? 'Ticket enviado a impresora'
        : `Error al imprimir: ${error_log}`,
    });
  } catch (error: any) {
    console.error('Error printing ticket:', error);
    return NextResponse.json(
      { error: error.message || 'Error al enviar a impresora' },
      { status: 500 }
    );
  }
}

// GET - Reimpresión de ticket anterior
export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const ticket_id = searchParams.get('ticket_id');
    const impresora_id = searchParams.get('impresora_id');

    if (!ticket_id) {
      return NextResponse.json({ error: 'ticket_id requerido' }, { status: 400 });
    }

    // Get ticket to reprint
    const { data: ticket, error: ticketError } = await supabase
      .from('tickets_impresion')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('id', parseInt(ticket_id))
      .single();

    if (ticketError || !ticket) {
      return NextResponse.json({ error: 'Ticket no encontrado' }, { status: 404 });
    }

    // If impresora_id provided, reprint directly
    if (impresora_id) {
      // Verify impresora exists
      const { data: impresora, error: impError } = await supabase
        .from('impresoras_config')
        .select('*')
        .eq('negocio_id', negocioId)
        .eq('id', parseInt(impresora_id))
        .single();

      if (impError || !impresora) {
        return NextResponse.json({ error: 'Impresora no encontrada' }, { status: 404 });
      }

      // TODO: Send to printer (same logic as POST /imprimir)
      const { error: updateError } = await supabase
        .from('tickets_impresion')
        .update({
          estatus: 'impreso',
          impresora_id: parseInt(impresora_id),
          intentos: (ticket.intentos || 0) + 1,
          fecha_impresion: new Date().toISOString(),
        })
        .eq('negocio_id', negocioId)
        .eq('id', parseInt(ticket_id));

      if (updateError) throw updateError;

      return NextResponse.json({
        success: true,
        message: 'Ticket reenviado a impresora',
        ticket,
      });
    }

    // Otherwise, just return ticket details for preview
    return NextResponse.json(ticket);
  } catch (error: any) {
    console.error('Error reprinting ticket:', error);
    return NextResponse.json({ error: 'Error al reimprimir' }, { status: 500 });
  }
}
