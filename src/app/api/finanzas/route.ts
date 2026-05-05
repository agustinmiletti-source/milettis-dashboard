import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

const SALES_CATEGORIES = ['Ventas en Local', 'Ventas Online'];
const PERIOD_MONTHS: Record<string, number> = {
  mes: 1,
  trimestre: 3,
  semestre: 6,
  anio: 12,
};
const HISTORICAL_MONTHS = 24;

type VentaRow = {
  fecha_venta: string | null;
  monto_total: number | null;
  canal: string | null;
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

function listMonths(startMonth: string, endMonth: string) {
  const { year: startYear, monthIndex: startMonthIndex } = parseMonth(startMonth);
  const { year: endYear, monthIndex: endMonthIndex } = parseMonth(endMonth);
  const cursor = new Date(startYear, startMonthIndex, 1);
  const end = new Date(endYear, endMonthIndex, 1);
  const months: string[] = [];

  while (cursor <= end) {
    months.push(formatMonth(cursor));
    cursor.setMonth(cursor.getMonth() + 1);
  }

  return months;
}

async function fetchVentasInRange(
  supabase: any,
  negocioId: number,
  startDate: string,
  endDate: string
): Promise<VentaRow[]> {
  const pageSize = 1000;
  let from = 0;
  const rows: VentaRow[] = [];

  while (true) {
    const { data, error } = await supabase
      .from('ventas')
      .select('fecha_venta, monto_total, canal')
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
    const periodo = searchParams.get('periodo') || 'mes';
    const selectedMonth = searchParams.get('mes') || getArgentinaMonth();
    const monthsForPeriod = PERIOD_MONTHS[periodo] || PERIOD_MONTHS.mes;
    const periodRange = getMonthRange(selectedMonth, monthsForPeriod);
    const historicalRange = getMonthRange(selectedMonth, HISTORICAL_MONTHS);

    const { data: allIngresos } = await supabase
      .from('ingresos_mensuales')
      .select('mes, monto, ingreso_categoria_id, ingresos_categorias(nombre, emoji)')
      .eq('negocio_id', negocioId)
      .gte('mes', historicalRange.startMonth)
      .lte('mes', historicalRange.endMonth)
      .order('mes', { ascending: false });

    const allVentas = await fetchVentasInRange(
      supabase,
      negocioId,
      historicalRange.startDate,
      historicalRange.endDate
    );

    const { data: allGastos } = await supabase
      .from('gastos_mensuales')
      .select('mes, monto, gasto_categoria_id, gastos_categorias(nombre, emoji)')
      .eq('negocio_id', negocioId)
      .gte('mes', historicalRange.startMonth)
      .lte('mes', historicalRange.endMonth)
      .order('mes', { ascending: false });

    const mesesMap: Record<string, { ingresos: number; gastos: number }> = {};
    for (const mes of listMonths(historicalRange.startMonth, historicalRange.endMonth)) {
      mesesMap[mes] = { ingresos: 0, gastos: 0 };
    }

    for (const i of allIngresos || []) {
      const cat = i.ingresos_categorias as any;
      if (SALES_CATEGORIES.includes(cat?.nombre)) continue;
      if (!mesesMap[i.mes]) mesesMap[i.mes] = { ingresos: 0, gastos: 0 };
      mesesMap[i.mes].ingresos += i.monto || 0;
    }

    for (const v of allVentas) {
      if (!v.fecha_venta) continue;
      const mes = v.fecha_venta.substring(0, 7);
      if (!mesesMap[mes]) mesesMap[mes] = { ingresos: 0, gastos: 0 };
      mesesMap[mes].ingresos += v.monto_total || 0;
    }

    for (const g of allGastos || []) {
      if (!mesesMap[g.mes]) mesesMap[g.mes] = { ingresos: 0, gastos: 0 };
      mesesMap[g.mes].gastos += g.monto || 0;
    }

    const meses = Object.entries(mesesMap).sort(([a], [b]) => a.localeCompare(b)).map(([mes, data]) => ({
      mes,
      ingresos: data.ingresos,
      gastos: data.gastos,
      resultado: data.ingresos - data.gastos,
      margen: data.ingresos > 0 ? ((data.ingresos - data.gastos) / data.ingresos) * 100 : 0,
    }));

    const filteredMonths = new Set(listMonths(periodRange.startMonth, periodRange.endMonth));
    const filteredMeses = meses.filter(m => filteredMonths.has(m.mes));

    const totalIngresos = filteredMeses.reduce((s, m) => s + m.ingresos, 0);
    const totalGastos = filteredMeses.reduce((s, m) => s + m.gastos, 0);
    const totalResultado = totalIngresos - totalGastos;
    const margenGeneral = totalIngresos > 0 ? ((totalIngresos - totalGastos) / totalIngresos) * 100 : 0;

    const ingCategMap: Record<string, { nombre: string; emoji: string; total: number }> = {};
    for (const i of allIngresos || []) {
      if (!filteredMonths.has(i.mes)) continue;
      const cat = i.ingresos_categorias as any;
      if (SALES_CATEGORIES.includes(cat?.nombre)) continue;
      const key = cat?.nombre || 'Otros';
      if (!ingCategMap[key]) ingCategMap[key] = { nombre: key, emoji: cat?.emoji || '📋', total: 0 };
      ingCategMap[key].total += i.monto || 0;
    }

    for (const v of allVentas) {
      if (!v.fecha_venta) continue;
      const mes = v.fecha_venta.substring(0, 7);
      if (!filteredMonths.has(mes)) continue;
      const key = v.canal === 'online' || v.canal === 'delivery' ? 'Ventas Online' : 'Ventas en Local';
      if (!ingCategMap[key]) {
        ingCategMap[key] = { nombre: key, emoji: key === 'Ventas Online' ? '🛒' : '🏪', total: 0 };
      }
      ingCategMap[key].total += v.monto_total || 0;
    }

    const gasCategMap: Record<string, { nombre: string; emoji: string; total: number }> = {};
    for (const g of allGastos || []) {
      if (!filteredMonths.has(g.mes)) continue;
      const cat = g.gastos_categorias as any;
      const key = cat?.nombre || 'Otros';
      if (!gasCategMap[key]) gasCategMap[key] = { nombre: key, emoji: cat?.emoji || '📋', total: 0 };
      gasCategMap[key].total += g.monto || 0;
    }

    const lastTwo = meses.filter(m => m.ingresos > 0 || m.gastos > 0).slice(-2);
    let crecimiento = 0;
    if (lastTwo.length === 2 && lastTwo[0].ingresos > 0) {
      crecimiento = ((lastTwo[1].ingresos - lastTwo[0].ingresos) / lastTwo[0].ingresos) * 100;
    }

    console.info('[api/finanzas] sales range', {
      negocioId,
      periodo,
      selectedMonth,
      startDate: periodRange.startDate,
      endDate: periodRange.endDate,
      historicalStartDate: historicalRange.startDate,
      historicalEndDate: historicalRange.endDate,
      ventasConsideradas: allVentas.filter(v => v.fecha_venta && filteredMonths.has(v.fecha_venta.substring(0, 7))).length,
      totalIngresos,
    });

    return NextResponse.json({
      periodo,
      meses: filteredMeses,
      allMeses: meses,
      totales: { ingresos: totalIngresos, gastos: totalGastos, resultado: totalResultado, margen: margenGeneral },
      topIngresos: Object.values(ingCategMap).sort((a, b) => b.total - a.total),
      topGastos: Object.values(gasCategMap).sort((a, b) => b.total - a.total),
      crecimiento,
    });
  } catch (error) {
    console.error('GET /api/finanzas error:', error);
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}
