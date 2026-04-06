import { requireAuth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';

/**
 * GET /api/inventario/consumo
 * Get consumption analysis with projections
 */
export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);

    const insumoId = searchParams.get('insumo_id');
    const dias = parseInt(searchParams.get('dias') || '30');

    if (!insumoId) {
      return NextResponse.json(
        { error: 'insumo_id required' },
        { status: 400 }
      );
    }

    // Get insumo details
    const { data: insumo, error: insumoError } = await supabase
      .from('insumos')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('id', parseInt(insumoId))
      .single();

    if (insumoError || !insumo) {
      return NextResponse.json({ error: 'Insumo not found' }, { status: 404 });
    }

    // Get consumption history
    const { data: consumoDiario, error: consumoError } = await supabase
      .from('consumo_diario')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('insumo_id', parseInt(insumoId))
      .gte('fecha', new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString().split('T')[0])
      .order('fecha', { ascending: true });

    if (consumoError) {
      throw consumoError;
    }

    const consumos = consumoDiario || [];

    // Calculate statistics
    const totalConsumido = consumos.reduce((sum, c) => sum + c.cantidad_consumida, 0);
    const promedioDiario = consumos.length > 0 ? totalConsumido / consumos.length : 0;
    const totalVentas = consumos.reduce((sum, c) => sum + c.numero_ventas, 0);

    const stockActual = insumo.stock_actual || 0;
    const diasRestantes = promedioDiario > 0 ? Math.round((stockActual / promedioDiario) * 10) / 10 : 0;

    // Calculate recommended purchase
    const puntoCritico = insumo.stock_minimo || 0;
    const cantidadComprar = Math.max(0, (insumo.punto_reorden || puntoCritico * 2) - stockActual);

    return NextResponse.json({
      insumo: {
        id: insumo.id,
        nombre: insumo.nombre,
        unidad: insumo.unidad,
        stock_actual: stockActual,
        stock_minimo: insumo.stock_minimo,
        punto_reorden: insumo.punto_reorden,
      },
      estadisticas: {
        total_consumido: totalConsumido,
        promedio_diario: Math.round(promedioDiario * 100) / 100,
        total_ventas: totalVentas,
        dias_estudiados: consumos.length,
      },
      proyecciones: {
        dias_restantes: diasRestantes,
        proxima_compra_sugerida: cantidadComprar,
        fecha_agotamiento: diasRestantes > 0
          ? new Date(Date.now() + diasRestantes * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
          : 'Inmediato',
      },
      consumo_historico: consumos,
    });
  } catch (error) {
    console.error('GET /api/inventario/consumo error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch consumption data' },
      { status: 500 }
    );
  }
}
