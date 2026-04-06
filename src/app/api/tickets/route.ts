import { requireAuth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);

    const mesa_id = searchParams.get('mesa_id');
    const fecha_inicio = searchParams.get('fecha_inicio');
    const fecha_fin = searchParams.get('fecha_fin');
    const estatus = searchParams.get('estatus');
    const limit = parseInt(searchParams.get('limit') || '100');

    let query = supabase
      .from('tickets_impresion')
      .select('*, mesas(numero)')
      .eq('negocio_id', negocioId)
      .order('fecha_impresion', { ascending: false })
      .limit(limit);

    if (mesa_id) {
      query = query.eq('mesa_id', parseInt(mesa_id));
    }

    if (estatus) {
      query = query.eq('estatus', estatus);
    }

    if (fecha_inicio) {
      query = query.gte('fecha_impresion', fecha_inicio);
    }

    if (fecha_fin) {
      query = query.lte('fecha_impresion', fecha_fin);
    }

    const { data, error } = await query;

    if (error) throw error;

    return NextResponse.json(data || []);
  } catch (error) {
    console.error('Error fetching tickets:', error);
    return NextResponse.json({ error: 'Error al cargar tickets' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const body = await req.json();
    const { mesa_id, venta_id, tipo, contenido_html } = body;

    if (!contenido_html) {
      return NextResponse.json({ error: 'HTML del ticket requerido' }, { status: 400 });
    }

    if (!tipo || !['mesa', 'mostrador'].includes(tipo)) {
      return NextResponse.json({ error: 'Tipo inválido' }, { status: 400 });
    }

    // Create ticket record
    const { data, error } = await supabase
      .from('tickets_impresion')
      .insert({
        negocio_id: negocioId,
        mesa_id: mesa_id || null,
        venta_id: venta_id || null,
        contenido_html,
        estatus: 'pendiente',
        intentos: 0,
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(data, { status: 201 });
  } catch (error: any) {
    console.error('Error creating ticket:', error);
    return NextResponse.json({ error: 'Error al crear ticket' }, { status: 500 });
  }
}

// DELETE - Unlikely to be used, but included for completeness
export async function DELETE(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID requerido' }, { status: 400 });
    }

    const ticket_id = parseInt(id);
    if (isNaN(ticket_id)) {
      return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
    }

    const { error } = await supabase
      .from('tickets_impresion')
      .delete()
      .eq('negocio_id', negocioId)
      .eq('id', ticket_id);

    if (error) throw error;

    return NextResponse.json({ success: true, message: 'Ticket eliminado' });
  } catch (error) {
    console.error('Error deleting ticket:', error);
    return NextResponse.json({ error: 'Error al eliminar ticket' }, { status: 500 });
  }
}
