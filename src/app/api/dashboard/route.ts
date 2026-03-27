import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

export async function GET() {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { data: insumos } = await supabase.from('insumos').select('*').eq('negocio_id', negocioId);
    const { data: mezclas } = await supabase.from('mezclas').select('*').eq('negocio_id', negocioId);
    const { data: recetas } = await supabase.from('recetas').select('*').eq('negocio_id', negocioId);
    const { data: historial } = await supabase.from('precio_historial').select('*').eq('negocio_id', negocioId).order('fecha', { ascending: false }).limit(20);

    const allInsumos = insumos || [];
    const sinPrecio = allInsumos.filter(i => i.precio_presentacion === 0 && !i.es_mezcla).map(i => ({ nombre: i.nombre, updated_at: i.updated_at }));
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const desactualizados = allInsumos.filter(i => i.updated_at < thirtyDaysAgo && i.precio_presentacion > 0).map(i => ({ nombre: i.nombre, updated_at: i.updated_at }));
    const insMap = new Map(allInsumos.map(i => [i.id, i]));
    const enrichedHistorial = (historial || []).map(h => ({ ...h, insumo_nombre: insMap.get(h.insumo_id)?.nombre || 'Desconocido' }));

    return NextResponse.json({
      sinPrecio, desactualizados, historial: enrichedHistorial,
      stats: { totalInsumos: allInsumos.filter(i => !i.es_mezcla).length, totalRecetas: (recetas || []).length, totalMezclas: (mezclas || []).length },
    });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}
