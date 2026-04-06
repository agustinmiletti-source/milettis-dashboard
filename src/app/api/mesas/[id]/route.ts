import { requireAuth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { id } = await params;
    const mesaId = parseInt(id);

    if (isNaN(mesaId)) {
      return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('mesas')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('id', mesaId)
      .single();

    if (error) {
      return NextResponse.json({ error: 'Mesa no encontrada' }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching mesa:', error);
    return NextResponse.json({ error: 'Error al cargar mesa' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { id } = await params;
    const mesaId = parseInt(id);

    if (isNaN(mesaId)) {
      return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
    }

    const body = await req.json();
    const { items, estado } = body;

    // Prevent updates when paying
    const { data: mesa, error: fetchError } = await supabase
      .from('mesas')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('id', mesaId)
      .single();

    if (fetchError || !mesa) {
      return NextResponse.json({ error: 'Mesa no encontrada' }, { status: 404 });
    }

    if (mesa.estado === 'pagando') {
      return NextResponse.json(
        { error: 'No se puede editar una mesa que está pagando' },
        { status: 400 }
      );
    }

    // Calculate total from items
    const total = Array.isArray(items)
      ? items.reduce((sum: number, item: any) => sum + (item.subtotal || 0), 0)
      : 0;

    // Update mesa
    const { data, error } = await supabase
      .from('mesas')
      .update({
        items: items || [],
        total_consumido: total,
        estado: estado || mesa.estado,
        updated_at: new Date().toISOString(),
      })
      .eq('negocio_id', negocioId)
      .eq('id', mesaId)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error updating mesa:', error);
    return NextResponse.json({ error: 'Error al actualizar mesa' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { id } = await params;
    const mesaId = parseInt(id);

    if (isNaN(mesaId)) {
      return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
    }

    const body = await req.json();
    const { metodo_pago, notas } = body;

    // Get mesa details
    const { data: mesa, error: fetchError } = await supabase
      .from('mesas')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('id', mesaId)
      .single();

    if (fetchError || !mesa) {
      return NextResponse.json({ error: 'Mesa no encontrada' }, { status: 404 });
    }

    // Create venta from mesa items
    if (mesa.items && mesa.items.length > 0) {
      const hoy = new Date();
      const fecha_venta = hoy.toISOString().split('T')[0];

      const { data: venta, error: ventaError } = await supabase
        .from('ventas')
        .insert({
          negocio_id: negocioId,
          fecha_venta,
          fecha_hora: new Date().toISOString(),
          monto_total: mesa.total_consumido,
          items: mesa.items,
          metodo_pago: metodo_pago || 'efectivo',
          notas: notas || `Mesa ${mesa.numero}`,
          mesa_id: mesaId,
          es_mesa_consumo: true,
        })
        .select()
        .single();

      if (ventaError) throw ventaError;
    }

    // Close mesa
    const { error: closeError } = await supabase
      .from('mesas')
      .update({
        estado: 'libre',
        items: [],
        total_consumido: 0,
        fecha_cierre: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('negocio_id', negocioId)
      .eq('id', mesaId);

    if (closeError) throw closeError;

    return NextResponse.json({ success: true, message: 'Mesa cerrada y venta creada' });
  } catch (error) {
    console.error('Error closing mesa:', error);
    return NextResponse.json({ error: 'Error al cerrar mesa' }, { status: 500 });
  }
}
