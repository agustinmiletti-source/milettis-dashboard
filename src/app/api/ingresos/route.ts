import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mes = searchParams.get('mes') || getCurrentMonth();

  const { data: categorias } = await supabase
    .from('ingresos_categorias')
    .select('*')
    .order('orden');

  const { data: ingresos } = await supabase
    .from('ingresos_mensuales')
    .select('*')
    .eq('mes', mes);

  const result = (categorias || []).map(cat => {
    const ingreso = (ingresos || []).find(g => g.ingreso_categoria_id === cat.id);
    return {
      ...cat,
      ingreso_id: ingreso?.id || null,
      monto: ingreso?.monto || 0,
      notas: ingreso?.notas || '',
    };
  });

  const totalMes = result.reduce((sum, g) => sum + g.monto, 0);

  // Get available months
  const { data: mesesData } = await supabase
    .from('ingresos_mensuales')
    .select('mes')
    .order('mes', { ascending: false });

  const mesesDisponibles = [...new Set((mesesData || []).map(m => m.mes))];
  if (!mesesDisponibles.includes(mes)) mesesDisponibles.unshift(mes);

  // Get last 6 months of totals
  const { data: allIngresos } = await supabase
    .from('ingresos_mensuales')
    .select('mes, monto')
    .order('mes', { ascending: false });

  const porMes: Record<string, number> = {};
  for (const g of allIngresos || []) {
    porMes[g.mes] = (porMes[g.mes] || 0) + (g.monto || 0);
  }

  // Also get gastos for comparison
  const { data: allGastos } = await supabase
    .from('gastos_mensuales')
    .select('mes, monto')
    .order('mes', { ascending: false });

  const gastosPorMes: Record<string, number> = {};
  for (const g of allGastos || []) {
    gastosPorMes[g.mes] = (gastosPorMes[g.mes] || 0) + (g.monto || 0);
  }

  // Merge all months
  const allMeses = [...new Set([...Object.keys(porMes), ...Object.keys(gastosPorMes)])].sort().slice(-6);
  const comparacion = allMeses.map(m => ({
    mes: m,
    ingresos: porMes[m] || 0,
    gastos: gastosPorMes[m] || 0,
    resultado: (porMes[m] || 0) - (gastosPorMes[m] || 0),
  }));

  return NextResponse.json({
    mes,
    categorias: result,
    totalMes,
    mesesDisponibles,
    comparacion,
  });
}

export async function POST(req: NextRequest) {
  const { mes, ingresos } = await req.json();

  if (!mes || !ingresos) {
    return NextResponse.json({ error: 'mes and ingresos required' }, { status: 400 });
  }

  for (const g of ingresos) {
    if (g.ingreso_id) {
      await supabase.from('ingresos_mensuales').update({
        monto: g.monto || 0,
        notas: g.notas || '',
      }).eq('id', g.ingreso_id);
    } else if (g.monto > 0 || g.notas) {
      await supabase.from('ingresos_mensuales').insert({
        ingreso_categoria_id: g.ingreso_categoria_id,
        mes,
        monto: g.monto || 0,
        notas: g.notas || '',
      });
    }
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest) {
  const { id } = await req.json();
  await supabase.from('ingresos_mensuales').delete().eq('id', id);
  return NextResponse.json({ success: true });
}

function getCurrentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
