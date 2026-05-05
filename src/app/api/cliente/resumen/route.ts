import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

type ActivityCandidate = {
  label: string;
  date: string | null;
};

function getArgentinaMonth() {
  const now = new Date();
  const argentinaTime = new Date(now.toLocaleString('en-US', { timeZone: 'America/Argentina/Buenos_Aires' }));
  return `${argentinaTime.getFullYear()}-${String(argentinaTime.getMonth() + 1).padStart(2, '0')}`;
}

function getMonthRange(month: string) {
  const [year, monthNumber] = month.split('-').map(Number);
  const start = new Date(year, monthNumber - 1, 1);
  const end = new Date(year, monthNumber, 1);

  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
}

function getLatestActivity(candidates: ActivityCandidate[]) {
  return candidates
    .filter(candidate => Boolean(candidate.date))
    .sort((a, b) => new Date(b.date || '').getTime() - new Date(a.date || '').getTime())[0] || null;
}

export async function GET() {
  try {
    const { supabase, negocioId } = await requireAuth();
    const mes = getArgentinaMonth();
    const { startDate, endDate } = getMonthRange(mes);

    const [
      ventasResult,
      gastosResult,
      mercaderiaCategoriaResult,
      insumosResult,
      ultimaVentaResult,
      ultimoGastoResult,
      ultimoMovimientoResult,
    ] = await Promise.all([
      supabase
        .from('ventas')
        .select('monto_total')
        .eq('negocio_id', negocioId)
        .gte('fecha_venta', startDate)
        .lt('fecha_venta', endDate),
      supabase
        .from('gastos_mensuales')
        .select('monto')
        .eq('negocio_id', negocioId)
        .eq('mes', mes),
      supabase
        .from('gastos_categorias')
        .select('id')
        .eq('negocio_id', negocioId)
        .ilike('nombre', '%mercader%')
        .maybeSingle(),
      supabase
        .from('insumos')
        .select('id, stock_actual, stock_minimo')
        .eq('negocio_id', negocioId)
        .eq('es_mezcla', false),
      supabase
        .from('ventas')
        .select('fecha_hora')
        .eq('negocio_id', negocioId)
        .order('fecha_hora', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('gastos_mensuales')
        .select('created_at')
        .eq('negocio_id', negocioId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('inventario_movimientos')
        .select('created_at')
        .eq('negocio_id', negocioId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (ventasResult.error) throw ventasResult.error;
    if (gastosResult.error) throw gastosResult.error;
    if (mercaderiaCategoriaResult.error) throw mercaderiaCategoriaResult.error;
    if (insumosResult.error) throw insumosResult.error;

    const mercaderiaCategoriaId = mercaderiaCategoriaResult.data?.id;
    const { data: mercaderiaGastos, error: mercaderiaError } = mercaderiaCategoriaId
      ? await supabase
        .from('gastos_mensuales')
        .select('monto')
        .eq('negocio_id', negocioId)
        .eq('mes', mes)
        .eq('gasto_categoria_id', mercaderiaCategoriaId)
      : { data: [], error: null };

    if (mercaderiaError) throw mercaderiaError;

    const ventasMes = (ventasResult.data || []).reduce((sum, venta) => sum + (venta.monto_total || 0), 0);
    const gastosMes = (gastosResult.data || []).reduce((sum, gasto) => sum + (gasto.monto || 0), 0);
    const mercaderiaMes = (mercaderiaGastos || []).reduce((sum, gasto) => sum + (gasto.monto || 0), 0);
    const insumos = insumosResult.data || [];
    const insumosCriticos = insumos.filter(insumo => (insumo.stock_actual || 0) <= (insumo.stock_minimo || 0)).length;
    const insumosBajos = insumos.filter(insumo => {
      const stockActual = insumo.stock_actual || 0;
      const stockMinimo = insumo.stock_minimo || 0;
      return stockActual > stockMinimo && stockActual <= stockMinimo + Math.round(stockMinimo * 0.2);
    }).length;

    const ultimaActividad = getLatestActivity([
      { label: 'Venta registrada', date: ultimaVentaResult.data?.fecha_hora || null },
      { label: 'Gasto registrado', date: ultimoGastoResult.data?.created_at || null },
      { label: 'Movimiento de inventario', date: ultimoMovimientoResult.data?.created_at || null },
    ]);

    return NextResponse.json({
      mes,
      ventasMes,
      gastosMes,
      mercaderiaMes,
      insumosCriticos,
      insumosBajos,
      ultimaActividad,
    });
  } catch (error) {
    console.error('GET /api/cliente/resumen error:', error);
    return NextResponse.json({ error: 'No se pudo cargar el resumen del cliente' }, { status: 500 });
  }
}
