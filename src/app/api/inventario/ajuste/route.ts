import { requireAuth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { AjusteStockSchema } from '@/lib/validation';

/**
 * PUT /api/inventario/ajuste
 * Adjust stock manually (for inventory counts, damage, etc.)
 */
export async function PUT(req: NextRequest) {
  try {
    const { supabase, negocioId, userId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const insumoId = parseInt(searchParams.get('insumo_id') || '0');

    if (!insumoId) {
      return NextResponse.json(
        { error: 'insumo_id required' },
        { status: 400 }
      );
    }

    const body = await req.json();

    // Validate
    const validation = AjusteStockSchema.safeParse(body);
    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.errors.forEach((err) => {
        const path = err.path.join('.');
        fieldErrors[path] = err.message;
      });
      return NextResponse.json({ fieldErrors }, { status: 400 });
    }

    const { stock_actual, stock_minimo, punto_reorden } = validation.data;

    // Get current insumo
    const { data: insumo, error: fetchError } = await supabase
      .from('insumos')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('id', insumoId)
      .single();

    if (fetchError || !insumo) {
      return NextResponse.json({ error: 'Insumo no encontrado' }, { status: 404 });
    }

    const stockAnterior = insumo.stock_actual || 0;
    const diferencia = stock_actual - stockAnterior;

    // Update insumo
    const { error: updateError } = await supabase
      .from('insumos')
      .update({
        stock_actual,
        stock_minimo,
        punto_reorden,
        updated_at: new Date().toISOString(),
      })
      .eq('id', insumoId)
      .eq('negocio_id', negocioId);

    if (updateError) {
      throw updateError;
    }

    // Register movement only if stock changed
    if (diferencia !== 0) {
      const { error: movError } = await supabase
        .from('inventario_movimientos')
        .insert({
          negocio_id: negocioId,
          insumo_id: insumoId,
          tipo: 'ajuste',
          cantidad: Math.abs(diferencia),
          stock_anterior: stockAnterior,
          stock_nuevo: stock_actual,
          descripcion: `Ajuste de inventario: ${diferencia > 0 ? '+' : ''}${diferencia} ${insumo.unidad}`,
          created_by: userId,
        });

      if (movError) {
        throw movError;
      }
    }

    return NextResponse.json({
      success: true,
      insumo_id: insumoId,
      stock_anterior: stockAnterior,
      stock_nuevo: stock_actual,
      diferencia,
    });
  } catch (error) {
    console.error('PUT /api/inventario/ajuste error:', error);
    return NextResponse.json(
      { error: 'Failed to adjust stock' },
      { status: 500 }
    );
  }
}
