import { requireAuth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';

/**
 * GET /api/inventario/movimientos
 * Get inventory movement history with filters
 */
export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);

    const insumoId = searchParams.get('insumo_id');
    const tipo = searchParams.get('tipo');
    const fechaInicio = searchParams.get('fecha_inicio');
    const fechaFin = searchParams.get('fecha_fin');
    const limit = parseInt(searchParams.get('limit') || '100');

    // Build query
    let query = supabase
      .from('inventario_movimientos')
      .select('*, insumos(nombre, unidad), auth.users(email)')
      .eq('negocio_id', negocioId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (insumoId) {
      query = query.eq('insumo_id', parseInt(insumoId));
    }

    if (tipo) {
      query = query.eq('tipo', tipo);
    }

    if (fechaInicio) {
      query = query.gte('created_at', `${fechaInicio}T00:00:00`);
    }

    if (fechaFin) {
      query = query.lte('created_at', `${fechaFin}T23:59:59`);
    }

    const { data: movimientos, error } = await query;

    if (error) {
      throw new Error(`Failed to fetch movements: ${error.message}`);
    }

    return NextResponse.json({
      movimientos: movimientos || [],
      total: (movimientos || []).length,
    });
  } catch (error) {
    console.error('GET /api/inventario/movimientos error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch movements' },
      { status: 500 }
    );
  }
}
