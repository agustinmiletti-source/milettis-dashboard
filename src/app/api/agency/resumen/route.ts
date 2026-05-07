import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import type { NegocioMembership } from '@/lib/permissions';

type ActivityCandidate = {
  label: string;
  date: string | null;
};

type AgencyEstado = 'OK' | 'Atención' | 'Crítico';

type AgencyNegocioResumen = {
  negocio_id: number;
  nombre: string;
  role: string;
  ventasMes: number;
  gastosMes: number;
  mercaderiaMes: number;
  insumosCriticos: number;
  insumosBajos: number;
  ultimaActividad: ActivityCandidate | null;
  estado: AgencyEstado;
};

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

function logMetricError(negocioId: number, metric: string, error: unknown) {
  console.error('GET /api/agency/resumen metric error:', {
    negocioId,
    metric,
    error,
  });
}

async function getVentasMes(
  supabase: Awaited<ReturnType<typeof requireAuth>>['supabase'],
  negocioId: number,
  startDate: string,
  endDate: string
) {
  try {
    const { data, error } = await supabase
      .from('ventas')
      .select('monto_total')
      .eq('negocio_id', negocioId)
      .gte('fecha_venta', startDate)
      .lt('fecha_venta', endDate);

    if (error) throw error;

    return (data || []).reduce((sum, venta) => sum + (Number(venta.monto_total) || 0), 0);
  } catch (error) {
    logMetricError(negocioId, 'ventasMes', error);
    return 0;
  }
}

async function getGastosMes(
  supabase: Awaited<ReturnType<typeof requireAuth>>['supabase'],
  negocioId: number,
  mes: string
) {
  try {
    const { data, error } = await supabase
      .from('gastos_mensuales')
      .select('monto')
      .eq('negocio_id', negocioId)
      .eq('mes', mes);

    if (error) throw error;

    return (data || []).reduce((sum, gasto) => sum + (Number(gasto.monto) || 0), 0);
  } catch (error) {
    logMetricError(negocioId, 'gastosMes', error);
    return 0;
  }
}

async function getMercaderiaMes(
  supabase: Awaited<ReturnType<typeof requireAuth>>['supabase'],
  negocioId: number,
  mes: string
) {
  try {
    const { data: categorias, error: categoriasError } = await supabase
      .from('gastos_categorias')
      .select('id')
      .eq('negocio_id', negocioId)
      .ilike('nombre', '%mercader%')
      .limit(10);

    if (categoriasError) throw categoriasError;

    const categoriaIds = (categorias || []).map(categoria => categoria.id);
    if (categoriaIds.length === 0) return 0;

    const { data: gastos, error: gastosError } = await supabase
      .from('gastos_mensuales')
      .select('monto')
      .eq('negocio_id', negocioId)
      .eq('mes', mes)
      .in('gasto_categoria_id', categoriaIds);

    if (gastosError) throw gastosError;

    return (gastos || []).reduce((sum, gasto) => sum + (Number(gasto.monto) || 0), 0);
  } catch (error) {
    logMetricError(negocioId, 'mercaderiaMes', error);
    return 0;
  }
}

async function getInsumosEstado(
  supabase: Awaited<ReturnType<typeof requireAuth>>['supabase'],
  negocioId: number
) {
  try {
    const { data, error } = await supabase
      .from('insumos')
      .select('id, stock_actual, stock_minimo, punto_reorden')
      .eq('negocio_id', negocioId)
      .eq('es_mezcla', false);

    if (error) throw error;

    const insumos = data || [];
    const insumosCriticos = insumos.filter(insumo => {
      return (Number(insumo.stock_actual) || 0) <= (Number(insumo.stock_minimo) || 0);
    }).length;
    const insumosBajos = insumos.filter(insumo => {
      const stockActual = Number(insumo.stock_actual) || 0;
      const stockMinimo = Number(insumo.stock_minimo) || 0;
      const puntoReorden = Number(insumo.punto_reorden) || 0;

      return stockActual > stockMinimo && stockActual <= puntoReorden;
    }).length;

    return { insumosCriticos, insumosBajos };
  } catch (error) {
    logMetricError(negocioId, 'insumos', error);
    return { insumosCriticos: 0, insumosBajos: 0 };
  }
}

async function getUltimaActividad(
  supabase: Awaited<ReturnType<typeof requireAuth>>['supabase'],
  negocioId: number
) {
  const candidates: ActivityCandidate[] = [];

  try {
    const { data, error } = await supabase
      .from('ventas')
      .select('fecha_hora')
      .eq('negocio_id', negocioId)
      .order('fecha_hora', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    candidates.push({ label: 'Venta registrada', date: data?.fecha_hora || null });
  } catch (error) {
    logMetricError(negocioId, 'ultimaActividad.ventas', error);
  }

  try {
    const { data, error } = await supabase
      .from('gastos_mensuales')
      .select('created_at')
      .eq('negocio_id', negocioId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    candidates.push({ label: 'Gasto registrado', date: data?.created_at || null });
  } catch (error) {
    logMetricError(negocioId, 'ultimaActividad.gastos', error);
  }

  try {
    const { data, error } = await supabase
      .from('inventario_movimientos')
      .select('created_at')
      .eq('negocio_id', negocioId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    candidates.push({ label: 'Movimiento de inventario', date: data?.created_at || null });
  } catch (error) {
    logMetricError(negocioId, 'ultimaActividad.inventario', error);
  }

  return getLatestActivity(candidates);
}

async function buildNegocioResumen(
  supabase: Awaited<ReturnType<typeof requireAuth>>['supabase'],
  membership: NegocioMembership,
  mes: string,
  startDate: string,
  endDate: string
): Promise<AgencyNegocioResumen> {
  const negocioId = membership.negocio_id;

  const [
    ventasMes,
    gastosMes,
    mercaderiaMes,
    insumosEstado,
    ultimaActividad,
  ] = await Promise.all([
    getVentasMes(supabase, negocioId, startDate, endDate),
    getGastosMes(supabase, negocioId, mes),
    getMercaderiaMes(supabase, negocioId, mes),
    getInsumosEstado(supabase, negocioId),
    getUltimaActividad(supabase, negocioId),
  ]);

  return {
    negocio_id: negocioId,
    nombre: membership.negocio?.nombre || 'Mi Negocio',
    role: membership.role,
    ventasMes,
    gastosMes,
    mercaderiaMes,
    insumosCriticos: insumosEstado.insumosCriticos,
    insumosBajos: insumosEstado.insumosBajos,
    ultimaActividad,
    estado: getEstado(
      ventasMes,
      gastosMes,
      mercaderiaMes,
      insumosEstado.insumosCriticos,
      insumosEstado.insumosBajos
    ),
  };
}

export async function GET() {
  try {
    const { supabase, userId, memberships } = await requireAuth();
    const activeMemberships = memberships.filter(membership => membership.status === 'active');
    const canUseAgency = activeMemberships.some(membership => CONSULTANT_ROLES.includes(membership.role));

    console.info('GET /api/agency/resumen auth:', {
      userId,
      membershipsCount: memberships.length,
      activeMembershipsCount: activeMemberships.length,
      canUseAgency,
    });

    if (!canUseAgency) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    const mes = getArgentinaMonth();
    const { startDate, endDate } = getMonthRange(mes);

    console.info('GET /api/agency/resumen processing negocios:', {
      mes,
      startDate,
      endDate,
      negocios: activeMemberships.map(membership => membership.negocio_id),
    });

    const negocios = await Promise.all(
      activeMemberships.map(membership => buildNegocioResumen(supabase, membership, mes, startDate, endDate))
    );

    return NextResponse.json({ mes, negocios });
  } catch (error) {
    console.error('GET /api/agency/resumen final error:', error);
    return NextResponse.json({ error: 'No se pudo cargar el resumen de agencia' }, { status: 500 });
  }
}
