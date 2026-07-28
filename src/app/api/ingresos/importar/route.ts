import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { extraerIngreso } from '@/lib/ingreso-ai';

async function categoriaActual(supabase: any, negocioId: number, canal: string, mes: string) {
  const { data: ex } = await supabase.from('ingresos_categorias').select('id').eq('negocio_id', negocioId).ilike('nombre', canal).limit(1);
  if (!ex?.length) return { categoriaId: null as number | null, actual: 0 };
  const categoriaId = ex[0].id as number;
  const { data: cur } = await supabase.from('ingresos_mensuales').select('monto').eq('negocio_id', negocioId).eq('ingreso_categoria_id', categoriaId).eq('mes', mes).limit(1);
  return { categoriaId, actual: cur?.length ? (Number(cur[0].monto) || 0) : 0 };
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth().catch(() => null);
  if (!auth) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  const { supabase, negocioId } = auth;

  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }); }

  // 1) Leer la captura y devolver lo detectado + lo ya registrado ese mes.
  if (body.action === 'leer') {
    if (!body.image) return NextResponse.json({ error: 'Subí una captura' }, { status: 400 });
    if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: 'Falta configurar ANTHROPIC_API_KEY en Vercel.' }, { status: 503 });
    try {
      const ing = await extraerIngreso({ image: body.image, mediaType: body.mediaType });
      if (!ing) return NextResponse.json({ error: 'No se pudo leer la captura' }, { status: 422 });
      const { actual } = await categoriaActual(supabase, negocioId, ing.canal, ing.mes);
      return NextResponse.json({ ...ing, actual });
    } catch (e) {
      console.error('ingreso importar leer error', e);
      return NextResponse.json({ error: 'Error al procesar' }, { status: 500 });
    }
  }

  // 2) Cargar el ingreso en la categoría del canal (sumar o reemplazar).
  if (body.action === 'crear') {
    const canal = String(body.canal || '').trim();
    const mes = /^\d{4}-\d{2}$/.test(body.mes || '') ? body.mes : new Date().toISOString().slice(0, 7);
    const monto = Math.max(0, Math.round(Number(body.monto) || 0));
    const modo = body.modo === 'reemplazar' ? 'reemplazar' : 'sumar';
    if (!canal) return NextResponse.json({ error: 'Falta el canal' }, { status: 400 });
    if (monto <= 0) return NextResponse.json({ error: 'Falta el monto' }, { status: 400 });

    try {
      // find-or-create categoría
      let categoriaId: number | null = null;
      const { data: ex } = await supabase.from('ingresos_categorias').select('id').eq('negocio_id', negocioId).ilike('nombre', canal).limit(1);
      if (ex?.length) {
        categoriaId = ex[0].id;
      } else {
        const { data: mx } = await supabase.from('ingresos_categorias').select('orden').eq('negocio_id', negocioId).order('orden', { ascending: false }).limit(1);
        const orden = (mx?.[0]?.orden || 0) + 1;
        const emoji = /pedidos/i.test(canal) ? '🛵' : /tienda/i.test(canal) ? '🛒' : '📥';
        const { data: cr } = await supabase.from('ingresos_categorias').insert({ nombre: canal, emoji, orden, negocio_id: negocioId }).select('id').single();
        categoriaId = cr?.id ?? null;
      }
      if (!categoriaId) return NextResponse.json({ error: 'No se pudo crear la categoría' }, { status: 500 });

      const { data: cur } = await supabase.from('ingresos_mensuales').select('id, monto').eq('negocio_id', negocioId).eq('ingreso_categoria_id', categoriaId).eq('mes', mes).limit(1);
      let total = monto;
      if (cur?.length) {
        total = modo === 'reemplazar' ? monto : (Number(cur[0].monto) || 0) + monto;
        await supabase.from('ingresos_mensuales').update({ monto: total, notas: 'Importado' }).eq('id', cur[0].id).eq('negocio_id', negocioId);
      } else {
        await supabase.from('ingresos_mensuales').insert({ ingreso_categoria_id: categoriaId, mes, monto, notas: 'Importado', negocio_id: negocioId });
      }
      return NextResponse.json({ ok: true, total });
    } catch (e) {
      console.error('ingreso importar crear error', e);
      return NextResponse.json({ error: 'No se pudo guardar' }, { status: 500 });
    }
  }

  return NextResponse.json({ error: 'Acción no válida' }, { status: 400 });
}
