import type { SupabaseClient } from '@supabase/supabase-js';
import { calcularMezclas, precioUnitarioInsumo } from './mezclas-costos';

// Recalcula el costo de TODAS las masas base del negocio y lo escribe en el
// insumo espejo de cada una. Se llama en cada lugar que puede mover el precio
// de una materia prima: editar un insumo, importar precios del costeo o aplicar
// una compra/factura. Si falla, no rompe la operación que lo llamó: devuelve el
// error y sigue.
export async function recalcularMezclas(
  client: SupabaseClient,
  negocioId: number
): Promise<{ actualizadas: number; errores: string[] }> {
  const errores: string[] = [];

  const [{ data: mezclas, error: errorMezclas }, { data: componentes, error: errorComponentes }, { data: insumos, error: errorInsumos }] =
    await Promise.all([
      client.from('mezclas').select('id, nombre, insumo_id, negocio_id').eq('negocio_id', negocioId),
      client.from('mezcla_componentes').select('mezcla_id, insumo_id, gramos').eq('negocio_id', negocioId),
      client.from('insumos').select('id, es_mezcla, precio_presentacion, cantidad, unidad').eq('negocio_id', negocioId),
    ]);

  if (errorMezclas || errorComponentes || errorInsumos) {
    const detalle = errorMezclas?.message || errorComponentes?.message || errorInsumos?.message || 'error desconocido';
    return { actualizadas: 0, errores: [`no se pudieron leer las mezclas: ${detalle}`] };
  }

  const calculadas = calcularMezclas({
    mezclas: mezclas || [],
    componentes: componentes || [],
    insumos: insumos || [],
  });

  let actualizadas = 0;
  for (const mezcla of calculadas) {
    const { error } = await client
      .from('insumos')
      .update({ precio_presentacion: mezcla.costoPorGramo, updated_at: new Date().toISOString() })
      .eq('id', mezcla.insumoId)
      .eq('negocio_id', negocioId);

    if (error) errores.push(`${mezcla.nombre}: ${error.message}`);
    else actualizadas += 1;
  }

  return { actualizadas, errores };
}

// Precio por gramo de una masa base ya calculada (para mostrar en la UI sin
// volver a consultar la base).
export function costoPorGramoDeMezcla(insumo: {
  es_mezcla?: boolean | number | null;
  precio_presentacion?: number | null;
  cantidad?: number | null;
  unidad?: string | null;
}): number {
  return precioUnitarioInsumo(insumo);
}
