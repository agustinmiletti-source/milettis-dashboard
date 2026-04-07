import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

/**
 * DELETE /api/ventas-pendientes/[id]
 * Cancelar entrega y restaurar stock
 */
export async function DELETE(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const id = req.nextUrl.pathname.split('/')[4]; // Extract ID from URL

    if (!id) {
      return NextResponse.json({ error: 'Entrega ID required' }, { status: 400 });
    }

    // Get entrega
    const { data: entrega, error: fetchError } = await supabase
      .from('ventas_pendientes')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('id', parseInt(id))
      .single();

    if (fetchError || !entrega) {
      return NextResponse.json({ error: 'Entrega no encontrada' }, { status: 404 });
    }

    // Delete entrega
    const { error: deleteError } = await supabase
      .from('ventas_pendientes')
      .delete()
      .eq('id', parseInt(id))
      .eq('negocio_id', negocioId);

    if (deleteError) {
      throw deleteError;
    }

    // Restore stock: Delete the inventory movements that were created for this entrega
    // (deductStockFromSale created movements with origen_id = entrega.id, origen_tipo = 'venta')
    const { data: movimientos } = await supabase
      .from('inventario_movimientos')
      .select('id, insumo_id, stock_anterior, tipo')
      .eq('negocio_id', negocioId)
      .eq('origen_id', entrega.id)
      .eq('origen_tipo', 'venta');

    if (movimientos && movimientos.length > 0) {
      // Reverse each movement by restoring stock
      for (const mov of movimientos) {
        await supabase
          .from('insumos')
          .update({
            stock_actual: mov.stock_anterior,
            updated_at: new Date().toISOString(),
          })
          .eq('id', mov.insumo_id)
          .eq('negocio_id', negocioId);

        // Delete the movement record
        await supabase
          .from('inventario_movimientos')
          .delete()
          .eq('id', mov.id);
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Entrega cancelada y stock restaurado',
    });
  } catch (error) {
    console.error('DELETE /api/ventas-pendientes/[id] error:', error);
    return NextResponse.json(
      { error: 'Failed to delete entrega' },
      { status: 500 }
    );
  }
}
