import { requireAuth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';

/**
 * GET /api/inventario/resumen
 * Returns all insumos with current stock and status
 */
export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const tipo = searchParams.get('tipo'); // 'critico', 'bajo', 'ok', null for all

    // Get all insumos with their current stock
    const { data: insumos, error } = await supabase
      .from('insumos')
      .select('*, categorias(nombre, emoji)')
      .eq('negocio_id', negocioId)
      .order('nombre');

    if (error) {
      throw new Error(`Failed to fetch insumos: ${error.message}`);
    }

    // Calculate status for each insumo
    const insumosConStatus = (insumos || []).map(insumo => {
      const stockCritico = insumo.stock_actual <= insumo.stock_minimo;
      const stockBajo = insumo.stock_actual <= insumo.stock_minimo + Math.round(insumo.stock_minimo * 0.2);
      const status = stockCritico ? 'critico' : stockBajo ? 'bajo' : 'ok';

      return {
        ...insumo,
        categoria_nombre: insumo.categorias?.nombre || null,
        categoria_emoji: insumo.categorias?.emoji || null,
        categorias: undefined,
        status,
      };
    });

    // Filter by status if requested
    let resultado = insumosConStatus;
    if (tipo && ['critico', 'bajo', 'ok'].includes(tipo)) {
      resultado = insumosConStatus.filter(i => i.status === tipo);
    }

    // Order by urgency (crítico first, then bajo)
    resultado.sort((a, b) => {
      const statusOrder: Record<string, number> = { critico: 0, bajo: 1, ok: 2 };
      return statusOrder[a.status] - statusOrder[b.status];
    });

    return NextResponse.json({
      insumos: resultado,
      resumen: {
        total: insumos?.length || 0,
        criticos: insumosConStatus.filter(i => i.status === 'critico').length,
        bajos: insumosConStatus.filter(i => i.status === 'bajo').length,
        ok: insumosConStatus.filter(i => i.status === 'ok').length,
      },
    });
  } catch (error) {
    console.error('GET /api/inventario error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch inventory' },
      { status: 500 }
    );
  }
}
