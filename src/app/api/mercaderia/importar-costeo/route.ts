import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { recalcularMezclas } from '@/lib/mezclas-recalculo';
import {
  COSTEO_NOTAS,
  planificarImportacion,
  type CosteoItem,
  type InsumoOps,
} from '@/lib/costeo-import';

// Importa los precios de compra del respaldo JSON de la app de costeo.
// Con dryRun sólo devuelve el plan (lo que usa la vista previa); sin dryRun lo
// aplica. Es un import de PRECIOS: nunca toca stock_actual.
const MAX_ITEMS = 500;

export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();

    let body: { items?: CosteoItem[]; dryRun?: boolean };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Falta el archivo o no es JSON válido' }, { status: 400 });
    }

    const items = Array.isArray(body?.items) ? body.items.slice(0, MAX_ITEMS) : null;
    if (!items || items.length === 0) {
      return NextResponse.json({ error: 'No hay insumos para importar en el archivo' }, { status: 400 });
    }

    const { data: insumos, error } = await supabase
      .from('insumos')
      .select('id, nombre, cantidad, unidad, precio_presentacion')
      .eq('negocio_id', negocioId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const plan = planificarImportacion(items, (insumos || []) as InsumoOps[]);

    if (body.dryRun) {
      return NextResponse.json({
        dryRun: true,
        filas: plan.filas,
        resumen: plan.resumen,
        truncado: (body?.items?.length || 0) > MAX_ITEMS,
      });
    }

    let actualizados = 0;
    let creados = 0;
    const errores: { nombre: string; motivo: string }[] = [];

    for (const fila of plan.filas) {
      if (fila.accion === 'actualizar' && fila.insumoId) {
        const { error: updateError } = await supabase
          .from('insumos')
          .update({
            precio_presentacion: fila.precio,
            cantidad: fila.cantidad,
            unidad: fila.unidad,
            updated_at: new Date().toISOString(),
          })
          .eq('id', fila.insumoId)
          .eq('negocio_id', negocioId);

        if (updateError) errores.push({ nombre: fila.nombre, motivo: updateError.message });
        else actualizados += 1;
        continue;
      }

      if (fila.accion === 'crear') {
        const { error: insertError } = await supabase
          .from('insumos')
          .insert({
            negocio_id: negocioId,
            nombre: fila.nombre,
            categoria_id: null,
            presentacion: '',
            cantidad: fila.cantidad,
            unidad: fila.unidad,
            precio_presentacion: fila.precio,
            proveedor: '',
            notas: COSTEO_NOTAS,
            es_mezcla: false,
            stock_actual: 0,
            updated_at: new Date().toISOString(),
          });

        if (insertError) errores.push({ nombre: fila.nombre, motivo: insertError.message });
        else creados += 1;
      }
    }

    // Los precios de las materias primas cambiaron: las masas base se recalculan.
    const mezclas = await recalcularMezclas(supabase, negocioId).catch(() => ({ actualizadas: 0, errores: [] }));

    return NextResponse.json({
      dryRun: false,
      resumen: plan.resumen,
      mezclasActualizadas: mezclas.actualizadas,
      actualizados,
      creados,
      errores,
    });
  } catch (error) {
    console.error('POST /api/mercaderia/importar-costeo error:', error);
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }
}
