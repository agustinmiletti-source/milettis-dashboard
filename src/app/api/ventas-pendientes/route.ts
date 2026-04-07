import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { VentaPendienteSchema } from '@/lib/validation';
import { deductStockFromSale } from '@/lib/inventory-service';

/**
 * GET /api/ventas-pendientes
 * Listar entregas pendientes
 */
export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get('limit') || '100');

    const { data: ventas, error } = await supabase
      .from('ventas_pendientes')
      .select('*')
      .eq('negocio_id', negocioId)
      .order('fecha_hora', { ascending: false })
      .limit(limit);

    if (error) {
      throw new Error(`Failed to fetch pending sales: ${error.message}`);
    }

    return NextResponse.json({
      ventas: ventas || [],
      total: (ventas || []).length,
    });
  } catch (error) {
    console.error('GET /api/ventas-pendientes error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch pending sales' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/ventas-pendientes
 * Registrar nueva entrega (sin ingreso automático)
 */
export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId, userId } = await requireAuth();
    const body = await req.json();

    // Validate
    const validation = VentaPendienteSchema.safeParse(body);
    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.errors.forEach((err) => {
        const path = err.path.join('.');
        fieldErrors[path] = err.message;
      });
      return NextResponse.json({ fieldErrors }, { status: 400 });
    }

    const { fecha_venta, items, cliente_nombre, cliente_telefono, tipo, notas } = validation.data;

    // Calculate total
    const monto_total = items.reduce((sum, item) => {
      return sum + item.cantidad * item.precio_unitario;
    }, 0);

    // Prepare items with subtotal
    const itemsWithSubtotal = items.map((item) => ({
      ...item,
      subtotal: item.cantidad * item.precio_unitario,
    }));

    // Insert entrega
    const { data: entrega, error } = await supabase
      .from('ventas_pendientes')
      .insert({
        negocio_id: negocioId,
        fecha_venta,
        fecha_hora: new Date().toISOString(),
        items: itemsWithSubtotal,
        monto_total,
        cliente_nombre: cliente_nombre || null,
        cliente_telefono: cliente_telefono || null,
        tipo,
        notas: notas || null,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating entrega:', error);
      return NextResponse.json(
        { error: 'Failed to create entrega', details: error.message },
        { status: 500 }
      );
    }

    // Deduct stock from inventory (sin crear ingreso)
    const inventoryResult = await deductStockFromSale(
      supabase,
      negocioId,
      items,
      entrega.id,
      userId
    );

    if (!inventoryResult.success) {
      console.warn('Inventory deduction had issues:', inventoryResult.error);
      // Don't fail, just log
    }

    return NextResponse.json({
      id: entrega.id,
      success: true,
      inventarioResumen: inventoryResult.consumoResumen,
    });
  } catch (error) {
    console.error('POST /api/ventas-pendientes error:', error);
    return NextResponse.json(
      { error: 'Failed to create entrega' },
      { status: 500 }
    );
  }
}
