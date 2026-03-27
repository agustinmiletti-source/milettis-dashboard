import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const periodo = searchParams.get('periodo') || 'mes'; // mes, trimestre, semestre, anio

  // Get all income and expense data
  const { data: allIngresos } = await supabase
    .from('ingresos_mensuales')
    .select('mes, monto, ingreso_categoria_id, ingresos_categorias(nombre, emoji)')
    .order('mes', { ascending: false });

  const { data: allGastos } = await supabase
    .from('gastos_mensuales')
    .select('mes, monto, gasto_categoria_id, gastos_categorias(nombre, emoji)')
    .order('mes', { ascending: false });

  // Aggregate by month
  const mesesMap: Record<string, { ingresos: number; gastos: number }> = {};

  for (const i of allIngresos || []) {
    if (!mesesMap[i.mes]) mesesMap[i.mes] = { ingresos: 0, gastos: 0 };
    mesesMap[i.mes].ingresos += i.monto || 0;
  }
  for (const g of allGastos || []) {
    if (!mesesMap[g.mes]) mesesMap[g.mes] = { ingresos: 0, gastos: 0 };
    mesesMap[g.mes].gastos += g.monto || 0;
  }

  // Build monthly series sorted
  const meses = Object.entries(mesesMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([mes, data]) => ({
      mes,
      ingresos: data.ingresos,
      gastos: data.gastos,
      resultado: data.ingresos - data.gastos,
      margen: data.ingresos > 0 ? ((data.ingresos - data.gastos) / data.ingresos) * 100 : 0,
    }));

  // Filter based on period
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  let filteredMeses = meses;
  if (periodo === 'mes') {
    filteredMeses = meses.slice(-1);
  } else if (periodo === 'trimestre') {
    filteredMeses = meses.slice(-3);
  } else if (periodo === 'semestre') {
    filteredMeses = meses.slice(-6);
  } else if (periodo === 'anio') {
    filteredMeses = meses.slice(-12);
  }

  // Totals for the period
  const totalIngresos = filteredMeses.reduce((s, m) => s + m.ingresos, 0);
  const totalGastos = filteredMeses.reduce((s, m) => s + m.gastos, 0);
  const totalResultado = totalIngresos - totalGastos;
  const margenGeneral = totalIngresos > 0 ? ((totalIngresos - totalGastos) / totalIngresos) * 100 : 0;

  // Top income categories for the period
  const ingCategMap: Record<string, { nombre: string; emoji: string; total: number }> = {};
  for (const i of allIngresos || []) {
    if (!filteredMeses.some(m => m.mes === i.mes)) continue;
    const cat = i.ingresos_categorias as any;
    const key = cat?.nombre || 'Otros';
    if (!ingCategMap[key]) ingCategMap[key] = { nombre: key, emoji: cat?.emoji || '📋', total: 0 };
    ingCategMap[key].total += i.monto || 0;
  }
  const topIngresos = Object.values(ingCategMap).sort((a, b) => b.total - a.total);

  // Top expense categories for the period
  const gasCategMap: Record<string, { nombre: string; emoji: string; total: number }> = {};
  for (const g of allGastos || []) {
    if (!filteredMeses.some(m => m.mes === g.mes)) continue;
    const cat = g.gastos_categorias as any;
    const key = cat?.nombre || 'Otros';
    if (!gasCategMap[key]) gasCategMap[key] = { nombre: key, emoji: cat?.emoji || '📋', total: 0 };
    gasCategMap[key].total += g.monto || 0;
  }
  const topGastos = Object.values(gasCategMap).sort((a, b) => b.total - a.total);

  // Month-over-month growth
  const lastTwo = meses.slice(-2);
  let crecimiento = 0;
  if (lastTwo.length === 2 && lastTwo[0].ingresos > 0) {
    crecimiento = ((lastTwo[1].ingresos - lastTwo[0].ingresos) / lastTwo[0].ingresos) * 100;
  }

  return NextResponse.json({
    periodo,
    currentMonth,
    meses: filteredMeses,
    allMeses: meses,
    totales: { ingresos: totalIngresos, gastos: totalGastos, resultado: totalResultado, margen: margenGeneral },
    topIngresos,
    topGastos,
    crecimiento,
  });
}
