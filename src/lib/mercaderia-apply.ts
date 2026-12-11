import type { SupabaseClient } from '@supabase/supabase-js';
import { recalcularMezclas } from './mezclas-recalculo';

export interface ItemMercaderia {
  insumo_id?: number;
  crear?: boolean;
  categoria_id?: number;
  nombre?: string;
  cantidad?: number;
  unidad?: string;
  precio?: number;
  proveedor?: string;
  sumarStock?: boolean;
}

// Aplica los renglones confirmados a Mercadería: actualiza precio de un insumo
// existente, o crea uno nuevo, y opcionalmente suma stock. Sirve con cualquier
// cliente (sesión de usuario con RLS, o admin service-role para el link público).
export async function aplicarMercaderiaItems(
  client: SupabaseClient,
  negocioId: number,
  items: ItemMercaderia[],
): Promise<{ actualizados: number; creados: number; stockSumado: number }> {
  let actualizados = 0, creados = 0, stockSumado = 0;

  for (const it of items) {
    const precio = Math.max(0, Math.round(Number(it.precio) || 0));
    const cantidad = Math.max(0, Math.round(Number(it.cantidad) || 0));
    const sumarStock = !!it.sumarStock;

    // Actualizar insumo existente
    if (it.insumo_id) {
      const insumoId = Number(it.insumo_id);
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (precio > 0) patch.precio_presentacion = precio;
      if (sumarStock && cantidad > 0) {
        const { data: cur } = await client.from('insumos').select('stock_actual').eq('id', insumoId).eq('negocio_id', negocioId).single();
        patch.stock_actual = (Number(cur?.stock_actual) || 0) + cantidad;
      }
      const { error } = await client.from('insumos').update(patch).eq('id', insumoId).eq('negocio_id', negocioId);
      if (!error) { actualizados++; if (patch.stock_actual !== undefined) stockSumado++; }
      continue;
    }

    // Crear insumo nuevo
    if (it.crear && String(it.nombre || '').trim()) {
      const { error } = await client.from('insumos').insert({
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

  // Una compra mueve precios de materias primas: las masas base se recalculan.
  if (actualizados > 0 || creados > 0) {
    await recalcularMezclas(client, negocioId).catch(() => null);
  }

  return { actualizados, creados, stockSumado };
}
