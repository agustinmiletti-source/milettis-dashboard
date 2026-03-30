import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { IngresoSchema } from '@/lib/validation';

export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const mes = searchParams.get('mes') || getCurrentMonth();

    const { data: categorias } = await supabase.from('ingresos_categorias').select('*').eq('negocio_id', negocioId).order('orden');
    const { data: ingresos } = await supabase.from('ingresos_mensuales').select('*').eq('negocio_id', negocioId).eq('mes', mes);

    const result = (categorias || []).map(cat => {
      const ingreso = (ingresos || []).find(g => g.ingreso_categoria_id === cat.id);
      return { ...cat, ingreso_id: ingreso?.id || null, monto: ingreso?.monto || 0, notas: ingreso?.notas || '' };
    });
    const totalMes = result.reduce((sum, g) => sum + g.monto, 0);

    const { data: mesesData } = await supabase.from('ingresos_mensuales').select('mes').eq('negocio_id', negocioId).order('mes', { ascending: false });
    const mesesDisponibles = [...new Set((mesesData || []).map(m => m.mes))];
    if (!mesesDisponibles.includes(mes)) mesesDisponibles.unshift(mes);

    // Comparison data
    const { data: allIngresos } = await supabase.from('ingresos_mensuales').select('mes, monto').eq('negocio_id', negocioId).order('mes', { ascending: false });
    const { data: allGastos } = await supabase.from('gastos_mensuales').select('mes, monto').eq('negocio_id', negocioId).order('mes', { ascending: false });

    const porMesIng: Record<string, number> = {};
    for (const i of allIngresos || []) porMesIng[i.mes] = (porMesIng[i.mes] || 0) + (i.monto || 0);
    const porMesGas: Record<string, number> = {};
    for (const g of allGastos || []) porMesGas[g.mes] = (porMesGas[g.mes] || 0) + (g.monto || 0);

    const allMeses = [...new Set([...Object.keys(porMesIng), ...Object.keys(porMesGas)])].sort().slice(-6);
    const comparacion = allMeses.map(m => ({ mes: m, ingresos: porMesIng[m] || 0, gastos: porMesGas[m] || 0, resultado: (porMesIng[m] || 0) - (porMesGas[m] || 0) }));

    return NextResponse.json({ mes, categorias: result, totalMes, mesesDisponibles, comparacion });
  } catch {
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

function getCurrentMonth() { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`; }
