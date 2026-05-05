import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import type { NegocioMembership } from '@/lib/permissions';

type ActivityCandidate = {
  label: string;
  date: string | null;
};

type AgencyEstado = 'OK' | 'Atención' | 'Crítico';
const CONSULTANT_ROLES = ['consultant', 'analyst', 'admin'];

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

function getEstado(
  ventasMes: number,
  gastosMes: number,
  mercaderiaMes: number,
  insumosCriticos: number,
  insumosBajos: number
): AgencyEstado {
  if (ventasMes <= 0 || insumosCriticos > 0) return 'Crítico';
  if (gastosMes <= 0 || mercaderiaMes <= 0 || insumosBajos > 0) return 'Atención';
  return 'OK';
}

export async function GET() {
  try {
    const { supabase, memberships } = await requireAuth();
    const activeMemberships = memberships.filter(membership => membership.status === 'active');
    const canUseAgency = activeMemberships.some(membership => CONSULTANT_ROLES.includes(membership.role));

    if (!canUseAgency) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    const mes = getArgentinaMonth();
    const { startDate, endDate } = getMonthRange(mes);

    const negocios = await Promise.all(activeMemberships.map(async (membership: NegocioMembership) => {
      const negocioId = membership.negocio_id;

      const [
        ventasResult,
        gastosResult,
        mercaderiaCategoriasResult,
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
          .limit(10),
        supabase
          .from('insumos')
          .select('id, stock_actual, stock_minimo, punto_reorden')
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
      if (mercaderiaCategoriasResult.error) throw mercaderiaCategoriasResult.error;
      if (insumosResult.error) throw insumosResult.error;

      const mercaderiaCategoriaIds = (mercaderiaCategoriasResult.data || []).map(categoria => categoria.id);
      const { data: mercaderiaGastos, error: mercaderiaError } = mercaderiaCategoriaIds.length > 0
        ? await supabase
          .from('gastos_mensuales')
          .select('monto')
          .eq('negocio_id', negocioId)
          .eq('mes', mes)
          .in('gasto_categoria_id', mercaderiaCategoriaIds)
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
        const puntoReorden = insumo.punto_reorden || 0;
        return stockActual > stockMinimo && stockActual <= puntoReorden;
      }).length;
      const ultimaActividad = getLatestActivity([
        { label: 'Venta registrada', date: ultimaVentaResult.data?.fecha_hora || null },
        { label: 'Gasto registrado', date: ultimoGastoResult.data?.created_at || null },
        { label: 'Movimiento de inventario', date: ultimoMovimientoResult.data?.created_at || null },
      ]);

      return {
        negocio_id: negocioId,
        nombre: membership.negocio?.nombre || 'Mi Negocio',
        role: membership.role,
        ventasMes,
        gastosMes,
        mercaderiaMes,
        insumosCriticos,
        insumosBajos,
        ultimaActividad,
        estado: getEstado(ventasMes, gastosMes, mercaderiaMes, insumosCriticos, insumosBajos),
      };
    }));

    return NextResponse.json({ mes, negocios });
  } catch (error) {
    console.error('GET /api/agency/resumen error:', error);
    return NextResponse.json({ error: 'No se pudo cargar el resumen de agencia' }, { status: 500 });
  }
}
