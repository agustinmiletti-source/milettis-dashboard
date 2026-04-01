import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { VentaSchema } from '@/lib/validation';

function getCurrentDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function getStartOfWeek() {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1);
  const start = new Date(now.setDate(diff));
  return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
}

function getStartOfMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

/**
 * GET /api/ventas?filtro=hoy|semana|mes&fecha_inicio=YYYY-MM-DD&fecha_fin=YYYY-MM-DD
 * Returns sales for the given period with summary statistics
 */
export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);

    const filtro = searchParams.get('filtro') || 'hoy';
    const hoy = getCurrentDate();
    let fechaInicio = searchParams.get('fecha_inicio');
    let fechaFin = searchParams.get('fecha_fin');

    // Determine date range based on filtro
    if (filtro === 'hoy') {
      fechaInicio = hoy;
      fechaFin = hoy;
    } else if (filtro === 'semana') {
      fechaInicio = getStartOfWeek();
      fechaFin = hoy;
    } else if (filtro === 'mes') {
      fechaInicio = getStartOfMonth();
      fechaFin = hoy;
    }

    // Fetch sales
    const { data: ventas, error } = await supabase
      .from('ventas')
      .select('*')
      .eq('negocio_id', negocioId)
      .gte('fecha_venta', fechaInicio || hoy)
      .lte('fecha_venta', fechaFin || hoy)
      .order('fecha_hora', { ascending: false });

    if (error) {
      throw new Error(`Failed to fetch sales: ${error.message}`);
    }

    // Calculate summary
    const totalVentas = (ventas || []).reduce((sum, v) => sum + v.monto_total, 0);
    const cantidadVentas = ventas?.length || 0;
    const promedioVenta = cantidadVentas > 0 ? Math.round(totalVentas / cantidadVentas) : 0;

    return NextResponse.json({
      ventas: ventas || [],
      resumen: {
        totalVentas,
        cantidadVentas,
        promedioVenta,
        fechaInicio,
        fechaFin,
        filtro,
      },
    });
  } catch (error) {
    console.error('GET /api/ventas error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch sales' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/ventas
 * Create a new sale
 */
export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const body = await req.json();

    // Validate
    const validation = VentaSchema.safeParse(body);
    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.errors.forEach((err) => {
        const path = err.path.join('.');
        fieldErrors[path] = err.message;
      });
      return NextResponse.json({ fieldErrors }, { status: 400 });
    }

    const { fecha_venta, items, metodo_pago, notas } = validation.data;

    // Calculate total
    const monto_total = items.reduce((sum, item) => {
      return sum + item.cantidad * item.precio_unitario;
    }, 0);

    // Prepare items with subtotal
    const itemsWithSubtotal = items.map((item) => ({
      ...item,
      subtotal: item.cantidad * item.precio_unitario,
    }));

    // Insert sale
    const { data: venta, error } = await supabase
      .from('ventas')
      .insert({
        negocio_id: negocioId,
        fecha_venta,
        fecha_hora: new Date().toISOString(),
        items: itemsWithSubtotal,
        monto_total,
        metodo_pago,
        notas,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating sale:', error);
      return NextResponse.json(
        { error: 'Failed to create sale', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ id: venta.id, success: true });
  } catch (error) {
    console.error('POST /api/ventas error:', error);
    return NextResponse.json(
      { error: 'Failed to create sale' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/ventas/:id
 * Update an existing sale
 */
export async function PUT(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Sale ID required' }, { status: 400 });
    }

    const body = await req.json();

    // Validate
    const validation = VentaSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: 'Invalid data' }, { status: 400 });
    }

    const { fecha_venta, items, metodo_pago, notas } = validation.data;

    // Calculate total
    const monto_total = items.reduce((sum, item) => {
      return sum + item.cantidad * item.precio_unitario;
    }, 0);

    // Prepare items with subtotal
    const itemsWithSubtotal = items.map((item) => ({
      ...item,
      subtotal: item.cantidad * item.precio_unitario,
    }));

    // Update sale
    const { error } = await supabase
      .from('ventas')
      .update({
        fecha_venta,
        items: itemsWithSubtotal,
        monto_total,
        metodo_pago,
        notas,
        updated_at: new Date().toISOString(),
      })
      .eq('id', parseInt(id))
      .eq('negocio_id', negocioId);

    if (error) {
      throw new Error(`Failed to update sale: ${error.message}`);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('PUT /api/ventas error:', error);
    return NextResponse.json(
      { error: 'Failed to update sale' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/ventas/:id
 * Delete a sale
 */
export async function DELETE(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Sale ID required' }, { status: 400 });
    }

    const { error } = await supabase
      .from('ventas')
      .delete()
      .eq('id', parseInt(id))
      .eq('negocio_id', negocioId);

    if (error) {
      throw new Error(`Failed to delete sale: ${error.message}`);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/ventas error:', error);
    return NextResponse.json(
      { error: 'Failed to delete sale' },
      { status: 500 }
    );
  }
}
