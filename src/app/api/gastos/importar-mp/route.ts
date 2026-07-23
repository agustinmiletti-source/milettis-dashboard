import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { extraerMovimientosMP } from '@/lib/mp-import';

function norm(s: string) { return s.toLowerCase().replace(/\s+/g, ' ').trim(); }

export async function POST(req: NextRequest) {
  const auth = await requireAuth().catch(() => null);
  if (!auth) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  const { supabase, negocioId } = auth;

  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }); }

  // 1) Leer el PDF → salidas enriquecidas con reglas guardadas + marca de duplicado.
  if (body.action === 'leer') {
    if (!body.pdf) return NextResponse.json({ error: 'Subí el PDF del resumen' }, { status: 400 });
    if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: 'Falta configurar ANTHROPIC_API_KEY en Vercel.' }, { status: 503 });

    let movs;
    try { movs = await extraerMovimientosMP(body.pdf); } catch { return NextResponse.json({ error: 'La lectura por IA no está configurada.' }, { status: 503 }); }
    if (!movs) return NextResponse.json({ error: 'No se pudo leer el PDF (¿es el Resumen de cuenta?)' }, { status: 422 });

    const { data: reglas } = await supabase.from('gasto_reglas').select('patron, tipo, ignorar').eq('negocio_id', negocioId);
    const reglaMap = new Map((reglas || []).map((r: any) => [r.patron, r]));

    const ids = movs.map(m => m.id).filter(Boolean);
    const yaSet = new Set<string>();
    if (ids.length) {
      const { data: existentes } = await supabase.from('gastos_mensuales').select('external_id').eq('negocio_id', negocioId).in('external_id', ids);
      (existentes || []).forEach((e: any) => e.external_id && yaSet.add(e.external_id));
    }

    const items = movs.map(m => {
      const patron = norm(m.destinatario);
      const regla: any = reglaMap.get(patron);
      return {
        ...m,
        patron,
        tipo: regla?.tipo || '',
        ignorar: regla?.ignorar || false,
        tieneRegla: !!regla,
        yaImportado: yaSet.has(m.id),
      };
    });
    return NextResponse.json({ items });
  }

  // 2) Crear los gastos confirmados + guardar reglas nuevas.
  if (body.action === 'crear') {
    const items = Array.isArray(body.items) ? body.items : [];
    let creados = 0, ignorados = 0, duplicados = 0;

    const catCache = new Map<string, number>();
    async function categoriaId(tipo: string): Promise<number | null> {
      const key = norm(tipo);
      if (catCache.has(key)) return catCache.get(key)!;
      const { data: ex } = await supabase.from('gastos_categorias').select('id').eq('negocio_id', negocioId).ilike('nombre', tipo).limit(1);
      let id: number | null = null;
      if (ex && ex.length) {
        id = ex[0].id;
      } else {
        const { data: mx } = await supabase.from('gastos_categorias').select('orden').eq('negocio_id', negocioId).order('orden', { ascending: false }).limit(1);
        const orden = (mx?.[0]?.orden || 0) + 1;
        const { data: cr } = await supabase.from('gastos_categorias').insert({ nombre: tipo, emoji: '📋', orden, negocio_id: negocioId }).select('id').single();
        id = cr?.id ?? null;
      }
      if (id != null) catCache.set(key, id);
      return id;
    }

    for (const it of items) {
      const patron = norm(String(it.destinatario || ''));
      const ignorar = !!it.ignorar;
      const tipo = String(it.tipo || '').trim();

      if (it.recordar && patron) {
        await supabase.from('gasto_reglas').upsert(
          { negocio_id: negocioId, patron, tipo: ignorar ? null : tipo, ignorar, updated_at: new Date().toISOString() },
          { onConflict: 'negocio_id,patron' },
        );
      }

      if (ignorar) { ignorados++; continue; }
      if (!tipo || !Number(it.monto)) continue;

      const extId = String(it.id || '') || null;
      if (extId) {
        const { data: dup } = await supabase.from('gastos_mensuales').select('id').eq('negocio_id', negocioId).eq('external_id', extId).limit(1);
        if (dup && dup.length) { duplicados++; continue; }
      }

      const fecha = /^\d{4}-\d{2}-\d{2}$/.test(String(it.fecha)) ? String(it.fecha) : new Date().toISOString().slice(0, 10);
      const catId = await categoriaId(tipo);
      const { error } = await supabase.from('gastos_mensuales').insert({
        negocio_id: negocioId,
        mes: fecha.substring(0, 7),
        fecha,
        gasto_categoria_id: catId,
        monto: Math.round(Number(it.monto) || 0),
        notas: `MP · ${String(it.destinatario || '').trim()}`,
        external_id: extId,
      });
      if (!error) creados++;
    }

    return NextResponse.json({ creados, ignorados, duplicados });
  }

  return NextResponse.json({ error: 'Acción no válida' }, { status: 400 });
}
