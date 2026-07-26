import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

// Aplica a Mercadería los renglones confirmados de una factura leída por IA:
// actualiza el precio de un insumo existente, o crea uno nuevo, y opcionalmente
// suma la cantidad al stock. Solo el dueño (requireAuth), pantalla sensible.
export async function POST(req: NextRequest) {
  const auth = await requireAuth().catch(() => null);
  if (!auth) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  const { supabase, negocioId } = auth;

  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }); }

  const items = Array.isArray(body.items) ? body.items : [];
  let actualizados = 0, creados = 0, stockSumado = 0;

  for (const it of items) {
    const precio = Math.max(0, Math.round(Number(it.precio) || 0));
    const cantidad = Math.max(0, Math.round(Number(it.cantidad) || 0));
    const sumarStock = !!it.sumarStock;

    // --- Actualizar un insumo existente ---
    if (it.insumo_id) {
      const insumoId = Number(it.insumo_id);
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (precio > 0) patch.precio_presentacion = precio;
      if (sumarStock && cantidad > 0) {
        const { data: cur } = await supabase.from('insumos').select('stock_actual').eq('id', insumoId).eq('negocio_id', negocioId).single();
        patch.stock_actual = (Number(cur?.stock_actual) || 0) + cantidad;
      }
      const { error } = await supabase.from('insumos').update(patch).eq('id', insumoId).eq('negocio_id', negocioId);
      if (!error) { actualizados++; if (patch.stock_actual !== undefined) stockSumado++; }
      continue;
    }

    // --- Crear un insumo nuevo ---
    if (it.crear && String(it.nombre || '').trim()) {
      const { error } = await supabase.from('insumos').insert({
        categoria_id: it.categoria_id ? Number(it.categoria_id) : null,
        nombre: String(it.nombre).trim(),
        presentacion: '',
        cantidad: cantidad > 0 ? cantidad : 1,
        unidad: String(it.unidad || 'un').trim(),
        precio_presentacion: precio,
        proveedor: String(it.proveedor || '').trim(),
        notas: '',
        es_mezcla: false,
        stock_actual: sumarStock ? cantidad : 0,
        updated_at: new Date().toISOString(),
        negocio_id: negocioId,
      });
      if (!error) { creados++; if (sumarStock && cantidad > 0) stockSumado++; }
      continue;
    }
  }

  return NextResponse.json({ actualizados, creados, stockSumado });
}
