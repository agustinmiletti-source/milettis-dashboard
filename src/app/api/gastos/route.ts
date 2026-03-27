import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// GET: returns categories + monthly expenses for a given month (or current)
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mes = searchParams.get('mes') || getCurrentMonth();

  const { data: categorias } = await supabase
    .from('gastos_categorias')
    .select('*')
    .order('orden');

  const { data: gastos } = await supabase
    .from('gastos_mensuales')
    .select('*')
    .eq('mes', mes);

  // Merge: for each category, attach the monthly entry (if exists)
  const result = (categorias || []).map(cat => {
    const gasto = (gastos || []).find(g => g.gasto_categoria_id === cat.id);
    return {
      ...cat,
      gasto_id: gasto?.id || null,
      monto: gasto?.monto || 0,
      notas: gasto?.notas || '',
    };
  });

  // Calculate totals
  const totalMes = result.reduce((sum, g) => sum + g.monto, 0);

  // Get available months that have data
  const { data: mesesData } = await supabase
    .from('gastos_mensuales')
    .select('mes')
    .order('mes', { ascending: false });

  const mesesDisponibles = [...new Set((mesesData || []).map(m => m.mes))];
  if (!mesesDisponibles.includes(mes)) {
    mesesDisponibles.unshift(mes);
  }

  return NextResponse.json({
    mes,
    categorias: result,
    totalMes,
    mesesDisponibles,
  });
}

// POST: save/update all expenses for a month at once
export async function POST(req: NextRequest) {
  const { mes, gastos } = await req.json();

  if (!mes || !gastos) {
    return NextResponse.json({ error: 'mes and gastos required' }, { status: 400 });
  }

  for (const g of gastos) {
    if (g.gasto_id) {
      // Update existing
      await supabase.from('gastos_mensuales').update({
        monto: g.monto || 0,
        notas: g.notas || '',
      }).eq('id', g.gasto_id);
    } else if (g.monto > 0 || g.notas) {
      // Create new
      await supabase.from('gastos_mensuales').insert({
        gasto_categoria_id: g.gasto_categoria_id,
        mes,
        monto: g.monto || 0,
        notas: g.notas || '',
      });
    }
  }

  return NextResponse.json({ success: true });
}

// DELETE: remove a specific expense entry
export async function DELETE(req: NextRequest) {
  const { id } = await req.json();
  await supabase.from('gastos_mensuales').delete().eq('id', id);
  return NextResponse.json({ success: true });
}

function getCurrentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
