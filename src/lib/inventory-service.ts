import { SupabaseClient } from '@supabase/supabase-js';

interface VentaItem {
  receta_id?: number;
  nombre: string;
  cantidad: number;
  precio_unitario: number;
}

interface RecetaIngrediente {
  insumo_id: number;
  cantidad: number;
  unidad: string;
}

interface Receta {
  id: number;
  nombre: string;
  unidades_rinde: number;
  tipo: string;
  composiciones?: Array<{ receta_id: number; cantidad: number }>;
}

/**
 * Deduct stock from insumos when a sale is made
 * Handles both simple recipes (direct ingredients) and composite recipes (sub-recipes)
 */
export async function deductStockFromSale(
  supabase: SupabaseClient,
  negocioId: number,
  ventaItems: VentaItem[],
  ventaId: number,
  userId: string
) {
  const consumoResumen: Array<{
    insumo_id: number;
    nombre: string;
    unidad: string;
    cantidad_consumida: number;
    stock_anterior: number;
    stock_nuevo: number;
  }> = [];

  const fecha = new Date().toISOString().split('T')[0];
  const consumoDiarioActualizaciones: Map<number, { cantidad_consumida: number; numero_ventas: number }> = new Map();

  try {
    for (const ventaItem of ventaItems) {
      if (!ventaItem.receta_id) {
        // Item without recipe (custom product) - no stock deduction
        continue;
      }

      // Get recipe details
      const { data: receta, error: recetaError } = await supabase
        .from('recetas')
        .select('*')
        .eq('negocio_id', negocioId)
        .eq('id', ventaItem.receta_id)
        .single();

      if (recetaError || !receta) {
        console.warn(`Recipe ${ventaItem.receta_id} not found for venta item`);
        continue;
      }

      // Get recipe ingredients
      const { data: ingredientes, error: ingredientesError } = await supabase
        .from('receta_ingredientes')
        .select('insumo_id, cantidad, insumos(unidad, nombre)')
        .eq('receta_id', ventaItem.receta_id);

      if (ingredientesError) {
        console.error(`Error fetching ingredients for recipe ${ventaItem.receta_id}:`, ingredientesError);
        continue;
      }

      // Calculate quantity per unit sold
      // If recipe makes 12 units and we sell 2 units, multiply ingredient by 2/12
      const quantityMultiplier = ventaItem.cantidad / (receta.unidades_rinde || 1);

      // Process each ingredient
      for (const ingrediente of ingredientes || []) {
        const insumoId = ingrediente.insumo_id;
        const cantidadConsumida = ingrediente.cantidad * quantityMultiplier;
        const unidad = (ingrediente.insumos as any)?.[0]?.unidad || '';
        const insumoNombre = (ingrediente.insumos as any)?.[0]?.nombre || '';

        // Get current stock
        const { data: insumo, error: insumoError } = await supabase
          .from('insumos')
          .select('stock_actual')
          .eq('negocio_id', negocioId)
          .eq('id', insumoId)
          .single();

        if (insumoError || !insumo) {
          console.warn(`Insumo ${insumoId} not found`);
          continue;
        }

        const stockAnterior = insumo.stock_actual || 0;
        const stockNuevo = Math.max(0, stockAnterior - cantidadConsumida);

        // Update insumo stock
        const { error: updateError } = await supabase
          .from('insumos')
          .update({
            stock_actual: stockNuevo,
            updated_at: new Date().toISOString(),
          })
          .eq('id', insumoId)
          .eq('negocio_id', negocioId);

        if (updateError) {
          console.error(`Error updating stock for insumo ${insumoId}:`, updateError);
          continue;
        }

        // Register movement
        const { error: movError } = await supabase
          .from('inventario_movimientos')
          .insert({
            negocio_id: negocioId,
            insumo_id: insumoId,
            tipo: 'consumo',
            cantidad: cantidadConsumida,
            stock_anterior: stockAnterior,
            stock_nuevo: stockNuevo,
            origen_id: ventaId,
            origen_tipo: 'venta',
            descripcion: `Consumo por venta #${ventaId}: ${ventaItem.cantidad}x ${ventaItem.nombre}`,
            created_by: userId,
          });

        if (movError) {
          console.error(`Error registering movement for insumo ${insumoId}:`, movError);
          continue;
        }

        // Track for consumo resumen
        consumoResumen.push({
          insumo_id: insumoId,
          nombre: insumoNombre,
          unidad,
          cantidad_consumida: Math.round(cantidadConsumida * 100) / 100,
          stock_anterior: stockAnterior,
          stock_nuevo: stockNuevo,
        });

        // Accumulate consumo_diario updates
        if (!consumoDiarioActualizaciones.has(insumoId)) {
          consumoDiarioActualizaciones.set(insumoId, { cantidad_consumida: 0, numero_ventas: 0 });
        }
        const actual = consumoDiarioActualizaciones.get(insumoId)!;
        actual.cantidad_consumida += cantidadConsumida;
        actual.numero_ventas += 1;
      }

      // Handle composite recipes (recipes that are made of other recipes)
      const composiciones = receta.composiciones || [];
      for (const composicion of composiciones) {
        // Recursively deduct stock for sub-recipes
        const { data: subReceta } = await supabase
          .from('recetas')
          .select('*')
          .eq('id', composicion.receta_id)
          .single();

        if (!subReceta) continue;

        // Create pseudo-venta items for sub-recipes
        const cantidadSubReceta = composicion.cantidad * quantityMultiplier;
        const subVentaItem = {
          receta_id: subReceta.id,
          nombre: subReceta.nombre,
          cantidad: cantidadSubReceta,
          precio_unitario: 0,
        };

        const subConsumo = await deductStockFromSale(
          supabase,
          negocioId,
          [subVentaItem],
          ventaId,
          userId
        );

        consumoResumen.push(...subConsumo.consumoResumen);
      }
    }

    // Update consumo_diario aggregation
    for (const [insumoId, { cantidad_consumida, numero_ventas }] of consumoDiarioActualizaciones) {
      const { data: existente } = await supabase
        .from('consumo_diario')
        .select('*')
        .eq('negocio_id', negocioId)
        .eq('insumo_id', insumoId)
        .eq('fecha', fecha)
        .single();

      if (existente) {
        // Update existing
        await supabase
          .from('consumo_diario')
          .update({
            cantidad_consumida: (existente.cantidad_consumida || 0) + cantidad_consumida,
            numero_ventas: (existente.numero_ventas || 0) + numero_ventas,
          })
          .eq('id', existente.id);
      } else {
        // Create new
        try {
          await supabase
            .from('consumo_diario')
            .insert({
              negocio_id: negocioId,
              insumo_id: insumoId,
              fecha,
              cantidad_consumida,
              numero_ventas,
            });
        } catch (err) {
          // Silently ignore if unique constraint violated (concurrent insert)
          console.warn('Consumo daily insert conflict, ignoring:', err instanceof Error ? err.message : 'unknown');
        }
      }
    }

    return {
      success: true,
      consumoResumen,
    };
  } catch (error) {
    console.error('Error deducting stock from sale:', error);
    return {
      success: false,
      consumoResumen: [],
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
