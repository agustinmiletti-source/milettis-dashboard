import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { VentaSchema } from '@/lib/validation';
import { deductStockFromSale } from '@/lib/inventory-service';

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

function getStartOfWeek() {
  const now = getArgentinaDate();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1);
  const start = new Date(now.setDate(diff));
  return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
}

function getStartOfMonth() {
  const now = getArgentinaDate();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

/**
 * GET /api/ventas?filtro=hoy|semana|mes&fecha_inicio=YYYY-MM-DD&fecha_fin=YYYY-MM-DD&canal=local|online|delivery&metodo_pago=...
 * Returns sales for the given period with summary statistics
 */
export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);

    const filtro = searchParams.get('filtro') || 'hoy';
    const metodoPago = searchParams.get('metodo_pago');
    const canal = searchParams.get('canal');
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
    let query = supabase
      .from('ventas')
      .select('*')
      .eq('negocio_id', negocioId)
      .gte('fecha_venta', fechaInicio || hoy)
      .lte('fecha_venta', fechaFin || hoy);

    // Add filter by payment method if provided
    if (metodoPago) {
      query = query.eq('metodo_pago', metodoPago);
    }

    // Add filter by canal if provided
    if (canal) {
      query = query.eq('canal', canal);
    }

    const { data: ventas, error } = await query.order('fecha_hora', { ascending: false });

    if (error) {
      throw new Error(`Failed to fetch sales: ${error.message}`);
    }

    // Calculate summary - EXCLUDE "Pago Online" from income (it's pending)
    // Only count: Local sales + Online Efectivo
    const ventasParaIngresos = (ventas || []).filter(v => {
      // Exclude online Pago Online (pending payment)
      if (v.canal === 'online' && v.metodo_pago === 'Pago Online') {
        return false;
      }
      return true;
    });

    const totalVentas = ventasParaIngresos.reduce((sum, v) => sum + v.monto_total, 0);
    const cantidadVentas = ventasParaIngresos.length || 0;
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
    const { supabase, negocioId, userId } = await requireAuth();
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

    const { fecha_venta, items, metodo_pago, notas, canal = 'local' } = validation.data;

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
        fecha_hora: getCurrentDateTime(),
        items: itemsWithSubtotal,
        monto_total,
        metodo_pago,
        notas,
        canal,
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

    // Deduct stock from inventory based on recipes
    const inventoryResult = await deductStockFromSale(
      supabase,
      negocioId,
      items,
      venta.id,
      userId
    );

    if (!inventoryResult.success) {
      console.warn('Inventory deduction had issues:', inventoryResult.error);
      // Don't fail the request, just log the issue
    }

    // Auto-save to ingresos with conditional logic based on canal and metodo_pago
    try {
      const mes = fecha_venta.substring(0, 7); // YYYY-MM format
      let shouldRegisterIncome = false;
      let categoryName = '';

      // Determine if income should be registered immediately
      if (canal === 'local') {
        // Local sales always register income
        shouldRegisterIncome = true;
        categoryName = 'Ventas en Local';
      } else if (canal === 'online') {
        // Online sales: only Efectivo registers income immediately
        if (metodo_pago === 'Efectivo') {
          shouldRegisterIncome = true;
          categoryName = 'Ventas Online';
        }
        // Pago Online does NOT register income (pending verification)
      }

      if (shouldRegisterIncome) {
        // Get the appropriate category
        const { data: categoria } = await supabase
          .from('ingresos_categorias')
          .select('id')
          .eq('nombre', categoryName)
          .single();

        if (categoria) {
          // Check if income entry for this month already exists
          const { data: ingresoExistente } = await supabase
            .from('ingresos_mensuales')
            .select('id, monto')
            .eq('mes', mes)
            .eq('negocio_id', negocioId)
            .eq('ingreso_categoria_id', categoria.id)
            .single();

          if (ingresoExistente) {
            // Update existing entry by adding the new sale amount
            await supabase
              .from('ingresos_mensuales')
              .update({ monto: ingresoExistente.monto + monto_total })
              .eq('id', ingresoExistente.id);
          } else {
            // Create new entry
            await supabase
              .from('ingresos_mensuales')
              .insert({
                mes,
                negocio_id: negocioId,
                ingreso_categoria_id: categoria.id,
                monto: monto_total,
              });
          }
        }
      }
    } catch (err) {
      // Log but don't fail the request if income update fails
      console.error('Error updating ingresos:', err);
    }

    return NextResponse.json({
      id: venta.id,
      success: true,
      inventarioResumen: inventoryResult.consumoResumen,
    });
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

    const { fecha_venta, items, metodo_pago, notas, canal = 'local' } = validation.data;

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
        canal,
        updated_at: getCurrentDateTime(),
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
