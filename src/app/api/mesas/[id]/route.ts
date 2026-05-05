import { requireAuth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { addSaleToMonthlyIncome } from '@/lib/sales-income';

// Get current date and time in Argentina timezone (UTC-3)
function getArgentinaDate() {
  const now = new Date();
  const argentinaTime = new Date(now.toLocaleString('en-US', { timeZone: 'America/Argentina/Buenos_Aires' }));
  return argentinaTime;
}

function getCurrentDate() {
  const now = getArgentinaDate();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function getCurrentDateTime() {
  const now = getArgentinaDate();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
}

function normalizePaymentMethod(metodoPago?: string) {
  const map: Record<string, string> = {
    efectivo: 'Efectivo',
    tarjeta: 'Tarjeta de Debito',
    transferencia: 'Transferencia',
    qr: 'QR',
    'tarjeta de debito': 'Tarjeta de Debito',
    'tarjeta de credito': 'Tarjeta de Credito',
  };

  if (!metodoPago) return 'Efectivo';
  return map[metodoPago.toLowerCase()] || metodoPago;
}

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
        updated_at: getCurrentDateTime(),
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
      const fecha_venta = getCurrentDate();
      const metodoPagoNormalizado = normalizePaymentMethod(metodo_pago);

      const { data: venta, error: ventaError } = await supabase
        .from('ventas')
        .insert({
          negocio_id: negocioId,
          fecha_venta,
          fecha_hora: getCurrentDateTime(),
          monto_total: mesa.total_consumido,
          items: mesa.items,
          metodo_pago: metodoPagoNormalizado,
          canal: 'local',
          notas: notas || `Mesa ${mesa.numero}`,
          mesa_id: mesaId,
          es_mesa_consumo: true,
        })
        .select()
        .single();

      if (ventaError) throw ventaError;

      try {
        await addSaleToMonthlyIncome(supabase, {
          negocioId,
          fechaVenta: fecha_venta,
          montoTotal: mesa.total_consumido,
          canal: 'local',
        });
      } catch (err) {
        console.error('Error updating ingresos for mesa sale:', err);
      }
    }

    // Close mesa
    const { error: closeError } = await supabase
      .from('mesas')
      .update({
        estado: 'libre',
        items: [],
        total_consumido: 0,
        fecha_cierre: getCurrentDateTime(),
        updated_at: getCurrentDateTime(),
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
