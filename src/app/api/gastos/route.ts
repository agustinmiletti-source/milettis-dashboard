import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

function isMercaderiaCategoria(nombre: string): boolean {
  const normalized = nombre.toLowerCase();
  return normalized.includes('mercadería') || normalized.includes('mercaderia');
}

export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const mes = searchParams.get('mes') || getCurrentMonth();

    const { data: categorias } = await supabase.from('gastos_categorias').select('*').eq('negocio_id', negocioId).order('orden');
    const { data: gastos } = await supabase.from('gastos_mensuales').select('*').eq('negocio_id', negocioId).eq('mes', mes);

    const result = (categorias || []).map(cat => {
      const categoryGastos = (gastos || []).filter(g => g.gasto_categoria_id === cat.id);
      const monto = categoryGastos.reduce((sum, g) => sum + (g.monto || 0), 0);
      const notas = categoryGastos.map(g => g.notas).filter(Boolean).join(', ');
      const hasMultiple = categoryGastos.length > 1;
      const entradas = categoryGastos
        .map(g => ({ id: g.id, monto: g.monto || 0, fecha: g.fecha || null, notas: g.notas || '' }))
        .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')));
      return { ...cat, gasto_id: categoryGastos[0]?.id || null, monto, notas, hasMultiple, gastoCount: categoryGastos.length, entradas };
    });

    const totalMes = result.reduce((sum, g) => sum + g.monto, 0);
    const { data: mesesData } = await supabase.from('gastos_mensuales').select('mes').eq('negocio_id', negocioId).order('mes', { ascending: false });
    const mesesDisponibles = [...new Set((mesesData || []).map(m => m.mes))];
    if (!mesesDisponibles.includes(mes)) mesesDisponibles.unshift(mes);

    return NextResponse.json({ mes, categorias: result, totalMes, mesesDisponibles });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const body = await req.json();

    // Formato nuevo: una entrada con fecha. Permite escribir el tipo (crea la
    // categoría si no existe) o pasar gasto_categoria_id.
    if (body.fecha && body.monto && (body.categoria_nombre || body.gasto_categoria_id)) {
      let categoriaId: number | undefined = body.gasto_categoria_id;

      if (!categoriaId && body.categoria_nombre) {
        const nombre = String(body.categoria_nombre).trim();
        const { data: existentes } = await supabase
          .from('gastos_categorias')
          .select('id')
          .eq('negocio_id', negocioId)
          .ilike('nombre', nombre)
          .limit(1);
        if (existentes && existentes.length) {
          categoriaId = existentes[0].id;
        } else {
          const { data: maxOrden } = await supabase
            .from('gastos_categorias')
            .select('orden')
            .eq('negocio_id', negocioId)
            .order('orden', { ascending: false })
            .limit(1);
          const orden = (maxOrden?.[0]?.orden || 0) + 1;
          const { data: creada, error: ce } = await supabase
            .from('gastos_categorias')
            .insert({ nombre, emoji: '📋', orden, negocio_id: negocioId })
            .select('id')
            .single();
          if (ce) return NextResponse.json({ error: ce.message }, { status: 500 });
          categoriaId = creada.id;
        }
      }

      // Clasificación fijo/variable (a nivel categoría). Si viene, se aplica.
      const clasif = body.clasificacion === 'fijo' ? 'fijo' : body.clasificacion === 'variable' ? 'variable' : null;
      if (clasif && categoriaId) {
        await supabase.from('gastos_categorias').update({ tipo: clasif }).eq('id', categoriaId).eq('negocio_id', negocioId);
      }

      const fecha = String(body.fecha);
      const mes = fecha.substring(0, 7);
      const { data, error } = await supabase
        .from('gastos_mensuales')
        .insert({
          negocio_id: negocioId,
          mes,
          fecha,
          gasto_categoria_id: categoriaId,
          monto: Math.round(Number(body.monto)) || 0,
          notas: body.notas || '',
        })
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, gasto: data });
    }

    // Check if it's a batch update (old format) or single gasto (new format)
    if (body.mes && body.gastos && Array.isArray(body.gastos)) {
      // Old format: batch update
      const { mes, gastos } = body;

      for (const g of gastos) {
        const { data: categoria } = await supabase
          .from('gastos_categorias')
          .select('id, nombre')
          .eq('id', g.gasto_categoria_id)
          .eq('negocio_id', negocioId)
          .maybeSingle();

        if (!categoria) {
          return NextResponse.json({ error: 'Categoría de gasto no encontrada' }, { status: 400 });
        }

        if (isMercaderiaCategoria(categoria.nombre)) {
          return NextResponse.json(
            { error: 'Mercadería debe editarse desde el desglose de mercadería' },
            { status: 400 }
          );
        }

        const { data: existingGastos } = await supabase
          .from('gastos_mensuales')
          .select('id')
          .eq('gasto_categoria_id', g.gasto_categoria_id)
          .eq('mes', mes)
          .eq('negocio_id', negocioId);

        if (existingGastos && existingGastos.length > 1) {
          console.warn('Skipping batch update for category with multiple gastos', {
            negocioId,
            mes,
            gasto_categoria_id: g.gasto_categoria_id,
            count: existingGastos.length,
          });
          return NextResponse.json(
            { error: 'Esta categoría tiene múltiples gastos y debe editarse desde su desglose' },
            { status: 409 }
          );
        }

        if (g.gasto_id) {
          await supabase.from('gastos_mensuales').update({ monto: g.monto || 0, notas: g.notas || '' }).eq('id', g.gasto_id).eq('negocio_id', negocioId);
        } else if (g.monto > 0 || g.notas) {
          await supabase.from('gastos_mensuales').insert({ gasto_categoria_id: g.gasto_categoria_id, mes, monto: g.monto || 0, notas: g.notas || '', negocio_id: negocioId });
        }
      }
    } else if (body.mes && body.gasto_categoria_id && body.monto) {
      // New format: single gasto with subcategory
      const { mes, gasto_categoria_id, gasto_subcategoria_id, monto, notas } = body;

      const { data: insertedGasto, error } = await supabase
        .from('gastos_mensuales')
        .insert({
          negocio_id: negocioId,
          mes,
          gasto_categoria_id,
          gasto_subcategoria_id: gasto_subcategoria_id || null,
          monto,
          notas: notas || '',
        })
        .select()
        .single();

      if (error) {
        throw new Error(`Failed to insert gasto: ${error.message}`);
      }

      return NextResponse.json({ success: true, gasto: insertedGasto });
    } else {
      return NextResponse.json({ error: 'Invalid request format' }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('POST /api/gastos error:', error);
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { id } = await req.json();
    await supabase.from('gastos_mensuales').delete().eq('id', id).eq('negocio_id', negocioId);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

function getCurrentMonth() { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`; }
