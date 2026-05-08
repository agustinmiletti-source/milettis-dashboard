import { requireAuth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { CompraSchema } from '@/lib/validation';

/**
 * POST /api/inventario/compra
 * Register a purchase and increase stock
 */
export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId, userId } = await requireAuth();
    const body = await req.json();

    // Validate
    const validation = CompraSchema.safeParse(body);
    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.errors.forEach((err) => {
        const path = err.path.join('.');
        fieldErrors[path] = err.message;
      });
      return NextResponse.json({ fieldErrors }, { status: 400 });
    }

    const { insumo_id, cantidad, precio_unitario, proveedor, notas } = validation.data;

    // Get current insumo
    const { data: insumo, error: fetchError } = await supabase
      .from('insumos')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('id', insumo_id)
      .single();

    if (fetchError || !insumo) {
      return NextResponse.json({ error: 'Insumo no encontrado' }, { status: 404 });
    }

    const stockAnterior = insumo.stock_actual || 0;
    const stockNuevo = stockAnterior + cantidad;

    // Update insumo stock
    const { error: updateError } = await supabase
      .from('insumos')
      .update({
        stock_actual: stockNuevo,
        updated_at: new Date().toISOString(),
      })
      .eq('id', insumo_id)
      .eq('negocio_id', negocioId);

    if (updateError) {
      throw updateError;
    }

    // Register movement
    const { error: movError } = await supabase
      .from('inventario_movimientos')
      .insert({
        negocio_id: negocioId,
        insumo_id,
        tipo: 'compra',
        cantidad,
        stock_anterior: stockAnterior,
        stock_nuevo: stockNuevo,
        descripcion: `Compra: ${cantidad} ${insumo.unidad}${proveedor ? ` - ${proveedor}` : ''}${notas ? ` - ${notas}` : ''}`,
        created_by: userId,
      });

    if (movError) {
      throw movError;
    }

    // MVP: las compras de inventario no impactan automaticamente en gastos para evitar duplicacion.
    // La mercaderia financiera se carga desde Gastos/Comprobantes.

    return NextResponse.json({
      success: true,
      insumo_id,
      stock_anterior: stockAnterior,
      stock_nuevo: stockNuevo,
      cantidad,
      monto_total: Math.round(cantidad * precio_unitario),
    });
  } catch (error) {
    console.error('POST /api/inventario/compra error:', error);
    return NextResponse.json(
      { error: 'Failed to register purchase' },
      { status: 500 }
    );
  }
}
