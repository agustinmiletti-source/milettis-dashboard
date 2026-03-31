import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getPrecioUnitario, Insumo } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const body = await req.json();

    const { componentes, costo_envase = 0, otros_costos = 0, unidades_rinde = 1 } = body;

    if (!componentes || componentes.length === 0) {
      return NextResponse.json({ error: 'Se requieren componentes' }, { status: 400 });
    }

    // Get all recipes and insumos for cost calculation
    const { data: recetas } = await supabase.from('recetas').select('*').eq('negocio_id', negocioId);
    const { data: allIngredientes } = await supabase.from('receta_ingredientes').select('*').eq('negocio_id', negocioId);
    const { data: insumos } = await supabase.from('insumos').select('*').eq('negocio_id', negocioId);

    const insMap = new Map((insumos || []).map(i => [i.id, i]));
    const recetasMap = new Map((recetas || []).map(r => [r.id, r]));

    // Helper function to calculate recipe cost
    const calcularCostoReceta = (recetaId: number): number => {
      const r = recetasMap.get(recetaId);
      if (!r) return 0;

      if (r.tipo === 'simple' || r.tipo === null) {
        const ingredientes = (allIngredientes || []).filter(ri => ri.receta_id === r.id);
        const costoIngredientes = ingredientes.reduce((sum: number, ri: any) => {
          const insumo = insMap.get(ri.insumo_id);
          const precioUnit = insumo ? getPrecioUnitario(insumo as Insumo) : 0;
          return sum + (ri.cantidad * precioUnit);
        }, 0);
        return costoIngredientes + (r.costo_envase || 0) + (r.otros_costos || 0);
      }

      return 0;
    };

    // Calculate component costs
    const detalles = componentes.map((comp: any) => {
      const compReceta = recetasMap.get(comp.receta_id);
      const compCosto = calcularCostoReceta(comp.receta_id);
      const compRinde = compReceta?.unidades_rinde || 1;
      const costoPorUnidad = compRinde > 0 ? compCosto / compRinde : compCosto;

      return {
        receta_nombre: compReceta?.nombre || `Receta #${comp.receta_id}`,
        cantidad: comp.cantidad,
        costo_unitario: costoPorUnidad,
        costo_total: costoPorUnidad * comp.cantidad,
      };
    });

    const costoComponentes = detalles.reduce((sum: number, d: any) => sum + d.costo_total, 0);
    const costoTotal = costoComponentes + costo_envase + otros_costos;
    const costoPorUnidad = unidades_rinde > 0 ? costoTotal / unidades_rinde : costoTotal;

    return NextResponse.json({
      costo_componentes: costoComponentes,
      costo_envase,
      otros_costos,
      costo_total: costoTotal,
      costo_por_unidad: costoPorUnidad,
      detalles,
    });
  } catch (error) {
    console.error('Error calculating composition cost:', error);
    return NextResponse.json({ error: 'Error al calcular el costo' }, { status: 500 });
  }
}
