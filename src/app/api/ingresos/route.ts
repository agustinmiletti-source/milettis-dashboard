import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

const SALES_CATEGORIES = ['Ventas en Local', 'Ventas Online'];
const COMPARISON_MONTHS = 6;
const AVAILABLE_MONTHS = 24;

type VentaRow = {
  fecha_venta: string | null;
  monto_total: number | null;
  canal?: string | null;
};

function getArgentinaMonth() {
  const now = new Date();
  const argentinaTime = new Date(now.toLocaleString('en-US', { timeZone: 'America/Argentina/Buenos_Aires' }));
  return `${argentinaTime.getFullYear()}-${String(argentinaTime.getMonth() + 1).padStart(2, '0')}`;
}

function parseMonth(month: string) {
  const [year, monthNumber] = month.split('-').map(Number);
  return { year, monthIndex: monthNumber - 1 };
}

function formatMonth(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function getMonthRange(endMonth: string, months: number) {
  const { year, monthIndex } = parseMonth(endMonth);
  const end = new Date(year, monthIndex + 1, 1);
  const start = new Date(year, monthIndex + 1 - months, 1);

  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
    startMonth: formatMonth(start),
    endMonth,
  };
}

async function fetchVentasInRange(
  supabase: any,
  negocioId: number,
  startDate: string,
  endDate: string,
  includeCanal = false
): Promise<VentaRow[]> {
  const pageSize = 1000;
  let from = 0;
  const rows: VentaRow[] = [];

  while (true) {
    const { data, error } = await supabase
      .from('ventas')
      .select(includeCanal ? 'fecha_venta, monto_total, canal' : 'fecha_venta, monto_total')
      .eq('negocio_id', negocioId)
      .gte('fecha_venta', startDate)
      .lt('fecha_venta', endDate)
      .order('fecha_venta', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) throw error;

    rows.push(...(data || []));
    if (!data || data.length < pageSize) break;
    from += pageSize;
  }

  return rows;
}

export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const mes = searchParams.get('mes') || getArgentinaMonth();
    const monthRange = getMonthRange(mes, 1);
    const comparisonRange = getMonthRange(mes, COMPARISON_MONTHS);
    const availableRange = getMonthRange(mes, AVAILABLE_MONTHS);

    const { data: categorias } = await supabase
      .from('ingresos_categorias')
      .select('*')
      .eq('negocio_id', negocioId)
      .order('orden');

    const { data: ingresos } = await supabase
      .from('ingresos_mensuales')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('mes', mes);

    const ventas = await fetchVentasInRange(
      supabase,
      negocioId,
      monthRange.startDate,
      monthRange.endDate,
      true
    );

    const ventasPorCategoria = ventas.reduce<Record<string, number>>((acc, venta) => {
      const categoria = venta.canal === 'online' || venta.canal === 'delivery' ? 'Ventas Online' : 'Ventas en Local';
      acc[categoria] = (acc[categoria] || 0) + (venta.monto_total || 0);
      return acc;
    }, {});

    const result = (categorias || []).map(cat => {
      const ingreso = (ingresos || []).find(g => g.ingreso_categoria_id === cat.id);
      const montoVentas = ventasPorCategoria[cat.nombre];
      return { ...cat, ingreso_id: ingreso?.id || null, monto: montoVentas ?? ingreso?.monto ?? 0, notas: ingreso?.notas || '' };
    });
    const totalMes = result.reduce((sum, g) => sum + g.monto, 0);

    const { data: mesesData } = await supabase
      .from('ingresos_mensuales')
      .select('mes')
      .eq('negocio_id', negocioId)
      .gte('mes', availableRange.startMonth)
      .lte('mes', availableRange.endMonth)
      .order('mes', { ascending: false });

    const ventasDisponibles = await fetchVentasInRange(
      supabase,
      negocioId,
      availableRange.startDate,
      availableRange.endDate
    );

    const mesesDisponibles = [...new Set([
      ...(mesesData || []).map(m => m.mes),
      ...ventasDisponibles.map(v => v.fecha_venta?.substring(0, 7)).filter(Boolean),
    ])];
    if (!mesesDisponibles.includes(mes)) mesesDisponibles.unshift(mes);

    const { data: allIngresos } = await supabase
      .from('ingresos_mensuales')
      .select('mes, monto, ingresos_categorias(nombre)')
      .eq('negocio_id', negocioId)
      .gte('mes', comparisonRange.startMonth)
      .lte('mes', comparisonRange.endMonth)
      .order('mes', { ascending: false });

    const allVentas = await fetchVentasInRange(
      supabase,
      negocioId,
      comparisonRange.startDate,
      comparisonRange.endDate
    );

    const { data: allGastos } = await supabase
      .from('gastos_mensuales')
      .select('mes, monto')
      .eq('negocio_id', negocioId)
      .gte('mes', comparisonRange.startMonth)
      .lte('mes', comparisonRange.endMonth)
      .order('mes', { ascending: false });

    const porMesIng: Record<string, number> = {};
    for (const i of allIngresos || []) {
      const cat = i.ingresos_categorias as any;
      if (SALES_CATEGORIES.includes(cat?.nombre)) continue;
      porMesIng[i.mes] = (porMesIng[i.mes] || 0) + (i.monto || 0);
    }
    for (const v of allVentas) {
      if (!v.fecha_venta) continue;
      const ventaMes = v.fecha_venta.substring(0, 7);
      porMesIng[ventaMes] = (porMesIng[ventaMes] || 0) + (v.monto_total || 0);
    }
    const porMesGas: Record<string, number> = {};
    for (const g of allGastos || []) porMesGas[g.mes] = (porMesGas[g.mes] || 0) + (g.monto || 0);

    const allMeses = [...new Set([...Object.keys(porMesIng), ...Object.keys(porMesGas)])].sort().slice(-COMPARISON_MONTHS);
    const comparacion = allMeses.map(m => ({
      mes: m,
      ingresos: porMesIng[m] || 0,
      gastos: porMesGas[m] || 0,
      resultado: (porMesIng[m] || 0) - (porMesGas[m] || 0),
    }));

    console.info('[api/ingresos] sales range', {
      negocioId,
      mes,
      startDate: monthRange.startDate,
      endDate: monthRange.endDate,
      ventasConsideradas: ventas.length,
      totalVentasMes: ventas.reduce((sum, venta) => sum + (venta.monto_total || 0), 0),
    });

    return NextResponse.json({ mes, categorias: result, totalMes, mesesDisponibles, comparacion });
  } catch (error) {
    console.error('GET /api/ingresos error:', error);
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { mes, ingresos } = await req.json();
    if (!mes || !ingresos) return NextResponse.json({ error: 'mes and ingresos required' }, { status: 400 });

    for (const g of ingresos) {
      if (g.ingreso_id) {
        await supabase.from('ingresos_mensuales').update({ monto: g.monto || 0, notas: g.notas || '' }).eq('id', g.ingreso_id).eq('negocio_id', negocioId);
      } else if (g.monto > 0 || g.notas) {
        await supabase.from('ingresos_mensuales').insert({ ingreso_categoria_id: g.ingreso_categoria_id, mes, monto: g.monto || 0, notas: g.notas || '', negocio_id: negocioId });
      }
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { id } = await req.json();
    await supabase.from('ingresos_mensuales').delete().eq('id', id).eq('negocio_id', negocioId);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}
