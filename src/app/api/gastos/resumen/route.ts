import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// Returns fixed cost summary for recipe cost integration
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mes = searchParams.get('mes') || getCurrentMonth();

  // Total gastos for the month
  const { data: gastos } = await supabase
    .from('gastos_mensuales')
    .select('monto')
    .eq('mes', mes);

  const totalGastos = (gastos || []).reduce((sum, g) => sum + (g.monto || 0), 0);

  // Get total production for the month (sum of unidades_rinde * unidades_vendidas_dia * 30)
  const { data: recetas } = await supabase.from('recetas').select('unidades_rinde, unidades_vendidas_dia');

  const totalUnidadesMes = (recetas || []).reduce((sum, r) => {
    return sum + (r.unidades_vendidas_dia || 0) * 30;
  }, 0);

  const costoPorUnidad = totalUnidadesMes > 0 ? totalGastos / totalUnidadesMes : 0;

  // Get last 6 months of totals for chart
  const { data: allGastos } = await supabase
    .from('gastos_mensuales')
    .select('mes, monto')
    .order('mes', { ascending: false });

  const porMes: Record<string, number> = {};
  for (const g of allGastos || []) {
    porMes[g.mes] = (porMes[g.mes] || 0) + (g.monto || 0);
  }

  const historial = Object.entries(porMes)
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 6)
    .reverse()
    .map(([mes, total]) => ({ mes, total }));

  return NextResponse.json({
    mes,
    totalGastos,
    totalUnidadesMes,
    costoPorUnidad,
    historial,
  });
}

function getCurrentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
