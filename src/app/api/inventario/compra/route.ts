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

    // Auto-register as expense in gastos_mensuales under "Mercadería" category
    try {
      const today = new Date();
      const mes = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
      const monto_total = Math.round(cantidad * precio_unitario);

      // Get or create "Mercadería" category
      const { data: mercaderiaCategoria } = await supabase
        .from('gastos_categorias')
        .select('id')
        .eq('negocio_id', negocioId)
        .ilike('nombre', '%mercader%')
        .single();

      if (mercaderiaCategoria) {
        // Check if expense entry exists for this month
        const { data: gastoExistente } = await supabase
          .from('gastos_mensuales')
          .select('id, monto')
          .eq('mes', mes)
          .eq('negocio_id', negocioId)
          .eq('gasto_categoria_id', mercaderiaCategoria.id)
          .single();

        if (gastoExistente) {
          // Update existing entry
          await supabase
            .from('gastos_mensuales')
            .update({ monto: gastoExistente.monto + monto_total })
            .eq('id', gastoExistente.id);
        } else {
          // Create new entry
          await supabase
            .from('gastos_mensuales')
            .insert({
              mes,
              negocio_id: negocioId,
              gasto_categoria_id: mercaderiaCategoria.id,
              monto: monto_total,
            });
        }
      }
    } catch (err) {
      // Log but don't fail - inventory is already updated
      console.warn('Error registering expense for purchase:', err);
    }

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
