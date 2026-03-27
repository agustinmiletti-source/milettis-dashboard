import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const mes = searchParams.get('mes') || getCurrentMonth();

    const { data: gastos } = await supabase.from('gastos_mensuales').select('monto').eq('negocio_id', negocioId).eq('mes', mes);
    const totalGastos = (gastos || []).reduce((sum, g) => sum + (g.monto || 0), 0);

    const { data: recetas } = await supabase.from('recetas').select('unidades_rinde, unidades_vendidas_dia').eq('negocio_id', negocioId);
    const totalUnidadesMes = (recetas || []).reduce((sum, r) => sum + (r.unidades_vendidas_dia || 0) * 30, 0);
    const costoPorUnidad = totalUnidadesMes > 0 ? totalGastos / totalUnidadesMes : 0;

    const { data: allGastos } = await supabase.from('gastos_mensuales').select('mes, monto').eq('negocio_id', negocioId).order('mes', { ascending: false });
    const porMes: Record<string, number> = {};
    for (const g of allGastos || []) porMes[g.mes] = (porMes[g.mes] || 0) + (g.monto || 0);
    const historial = Object.entries(porMes).sort(([a], [b]) => b.localeCompare(a)).slice(0, 6).reverse().map(([mes, total]) => ({ mes, total }));

    return NextResponse.json({ mes, totalGastos, totalUnidadesMes, costoPorUnidad, historial });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

function getCurrentMonth() { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`; }
