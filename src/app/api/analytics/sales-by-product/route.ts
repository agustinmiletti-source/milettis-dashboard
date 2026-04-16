import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

interface VentaItem {
  receta_id?: number;
  nombre: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}

interface Venta {
  id: number;
  fecha_venta: string;
  fecha_hora: string;
  items: VentaItem[];
  monto_total: number;
}

interface ProductoStats {
  receta_id: number | null;
  nombre: string;
  categoria: string;
  totalUnidades: number;
  totalIngresos: number;
  porcentajeIngresos: number;
  diaMaximo: { fecha: string; cantidad: number };
  diaMinimo: { fecha: string; cantidad: number };
  horaMaxima: { hora: string; cantidad: number };
  ventasPromedioDia: number;
  ventasUltimos7Dias: number;
  tendencia: { porcentaje: number; direccion: 'up' | 'down' };
  stockActual: number;
  stockRecomendado: number;
  alerta: null | 'parado' | 'critico' | 'bajo';
}

function getCurrentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getDateRange(periodo: string) {
  const today = new Date();
  const inicio = new Date();

  if (periodo === 'diario') {
    // Today only
    return {
      inicio: today.toISOString().split('T')[0],
      fin: today.toISOString().split('T')[0],
    };
  } else if (periodo === 'semanal') {
    // Last 7 days
    inicio.setDate(today.getDate() - 6);
    return {
      inicio: inicio.toISOString().split('T')[0],
      fin: today.toISOString().split('T')[0],
    };
  } else if (periodo === 'mensual') {
    // This month
    inicio.setDate(1);
    return {
      inicio: inicio.toISOString().split('T')[0],
      fin: today.toISOString().split('T')[0],
    };
  }

  // Default: monthly
  inicio.setDate(1);
  return {
    inicio: inicio.toISOString().split('T')[0],
    fin: today.toISOString().split('T')[0],
  };
}

export async function GET(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { searchParams } = new URL(req.url);

    const periodo = searchParams.get('periodo') || 'mensual';
    const fechaInicio = searchParams.get('fecha_inicio');
    const fechaFin = searchParams.get('fecha_fin');

    // Determine date range
    let dateRange;
    if (fechaInicio && fechaFin) {
      dateRange = { inicio: fechaInicio, fin: fechaFin };
    } else {
      dateRange = getDateRange(periodo);
    }

    // Fetch all sales for the business and date range
    const { data: ventas, error: ventasError } = await supabase
      .from('ventas')
      .select('*')
      .eq('negocio_id', negocioId)
      .gte('fecha_venta', dateRange.inicio)
      .lte('fecha_venta', dateRange.fin)
      .order('fecha_venta', { ascending: false });

    if (ventasError) {
      throw new Error(`Error fetching ventas: ${ventasError.message}`);
    }

    // Fetch all recipes to map receta_id to name and category
    const { data: recetas, error: recetasError } = await supabase
      .from('recetas')
      .select('id, nombre, categoria_id')
      .eq('negocio_id', negocioId);

    const { data: categorias } = await supabase
      .from('receta_categorias')
      .select('id, nombre');

    if (recetasError) {
      throw new Error(`Error fetching recetas: ${recetasError.message}`);
    }

    // Build lookup maps
    const recetaMap = new Map(recetas?.map(r => [r.id, r]) || []);
    const categoriaMap = new Map(categorias?.map(c => [c.id, c.nombre]) || []);

    // Get previous period for trend calculation
    const prevStart = new Date(dateRange.inicio);
    prevStart.setDate(prevStart.getDate() - (new Date(dateRange.fin).getDate() - new Date(dateRange.inicio).getDate() + 1));

    const { data: ventasPrev } = await supabase
      .from('ventas')
      .select('*')
      .eq('negocio_id', negocioId)
      .gte('fecha_venta', prevStart.toISOString().split('T')[0])
      .lt('fecha_venta', dateRange.inicio);

    // Aggregate sales by product
    const productStats = new Map<number | string, {
      totalUnidades: number;
      totalIngresos: number;
      ventasPorDia: Map<string, number>;
      ventasPorHora: Map<string, number>;
      ultimosDatos: { fecha_venta: string; fecha_hora: string }[];
      nombre: string;
      categoria: string;
      receta_id: number | null;
    }>();

    const procesarVentas = (ventasArray: Venta[], esAnterior: boolean = false) => {
      for (const venta of ventasArray || []) {
        for (const item of venta.items || []) {
          const key = item.receta_id ? `rec_${item.receta_id}` : `item_${item.nombre}`;
          const receta = item.receta_id ? recetaMap.get(item.receta_id) : null;
          const categoria = receta ? categoriaMap.get(receta.categoria_id) || 'Sin categoría' : 'Sin categoría';

          if (!productStats.has(key)) {
            productStats.set(key, {
              totalUnidades: 0,
              totalIngresos: 0,
              ventasPorDia: new Map(),
              ventasPorHora: new Map(),
              ultimosDatos: [],
              nombre: item.nombre,
              categoria,
              receta_id: item.receta_id || null,
            });
          }

          const stats = productStats.get(key)!;
          if (!esAnterior) {
            stats.totalUnidades += item.cantidad;
            stats.totalIngresos += item.subtotal;

            // Aggregate by day
            const dia = venta.fecha_venta;
            stats.ventasPorDia.set(dia, (stats.ventasPorDia.get(dia) || 0) + item.cantidad);

            // Aggregate by hour
            const hora = new Date(venta.fecha_hora).toISOString().split('T')[1].substring(0, 2) + ':00';
            stats.ventasPorHora.set(hora, (stats.ventasPorHora.get(hora) || 0) + item.cantidad);

            stats.ultimosDatos.push({ fecha_venta: venta.fecha_venta, fecha_hora: venta.fecha_hora });
          }
        }
      }
    };

    procesarVentas(ventas as Venta[]);

    // Build product analytics
    const totalIngresos = Array.from(productStats.values()).reduce((sum, p) => sum + p.totalIngresos, 0);
    const productos: ProductoStats[] = [];

    for (const [key, stats] of productStats.entries()) {
      if (stats.totalUnidades === 0) continue;

      // Find day with max/min sales
      const diasOrdenados = Array.from(stats.ventasPorDia.entries()).sort((a, b) => b[1] - a[1]);
      const diaMaximo = diasOrdenados[0];
      const diaMinimo = diasOrdenados[diasOrdenados.length - 1];

      // Find peak hour
      const horasOrdenadas = Array.from(stats.ventasPorHora.entries()).sort((a, b) => b[1] - a[1]);
      const horaMaxima = horasOrdenadas[0];

      // Calculate average per day
      const diasUnicos = new Set(stats.ultimosDatos.map(d => d.fecha_venta)).size;
      const ventasPromedioDia = diasUnicos > 0 ? Math.round(stats.totalUnidades / diasUnicos * 100) / 100 : 0;

      // Calculate last 7 days sales
      const hace7Dias = new Date();
      hace7Dias.setDate(hace7Dias.getDate() - 6);
      const ventasUltimos7 = Array.from(stats.ventasPorDia.entries())
        .filter(([fecha]) => new Date(fecha) >= hace7Dias)
        .reduce((sum, [_, qty]) => sum + qty, 0);

      // Calculate trend
      let tendencia = 0;
      const procesarPrev = (ventasArray: Venta[]) => {
        let totalPrev = 0;
        for (const venta of ventasArray || []) {
          for (const item of venta.items || []) {
            if ((item.receta_id && stats.receta_id === item.receta_id) ||
                (!item.receta_id && stats.nombre === item.nombre)) {
              totalPrev += item.cantidad;
            }
          }
        }
        return totalPrev;
      };

      const ventasAnterior = procesarPrev(ventasPrev as Venta[]);
      const ventasActuales = stats.totalUnidades;

      if (ventasAnterior > 0) {
        tendencia = Math.round(((ventasActuales - ventasAnterior) / ventasAnterior) * 100);
      } else if (ventasActuales > 0) {
        tendencia = 100; // New product or no previous sales
      }

      // Stock recommendation: average daily × 3 days safety buffer
      const stockRecomendado = Math.ceil(ventasPromedioDia * 3);

      // Determine alert status
      let alerta: ProductoStats['alerta'] = null;
      if (stats.totalUnidades === 0) {
        alerta = 'parado';
      } else if (ventasPromedioDia > 0 && (3 / ventasPromedioDia) < 3) {
        // Less than 3 days of stock at current pace
        alerta = 'critico';
      } else if (ventasPromedioDia > 0 && (7 / ventasPromedioDia) < 7) {
        // Less than 7 days of stock at current pace
        alerta = 'bajo';
      }

      productos.push({
        receta_id: stats.receta_id,
        nombre: stats.nombre,
        categoria: stats.categoria,
        totalUnidades: stats.totalUnidades,
        totalIngresos: stats.totalIngresos,
        porcentajeIngresos: totalIngresos > 0 ? Math.round((stats.totalIngresos / totalIngresos) * 10000) / 100 : 0,
        diaMaximo: {
          fecha: diaMaximo?.[0] || '',
          cantidad: diaMaximo?.[1] || 0,
        },
        diaMinimo: {
          fecha: diaMinimo?.[0] || '',
          cantidad: diaMinimo?.[1] || 0,
        },
        horaMaxima: {
          hora: horaMaxima?.[0] || '00:00',
          cantidad: horaMaxima?.[1] || 0,
        },
        ventasPromedioDia,
        ventasUltimos7Dias: ventasUltimos7,
        tendencia: {
          porcentaje: tendencia,
          direccion: tendencia >= 0 ? 'up' : 'down',
        },
        stockActual: 0, // Will be populated from inventario if needed
        stockRecomendado,
        alerta,
      });
    }

    // Sort by total sales descending
    productos.sort((a, b) => b.totalUnidades - a.totalUnidades);

    const resumen = {
      totalProductos: productos.length,
      totalUnidades: productos.reduce((sum, p) => sum + p.totalUnidades, 0),
      totalIngresos,
      productoTopVentas: productos[0] || null,
      productoTopIngresos: [...productos].sort((a, b) => b.totalIngresos - a.totalIngresos)[0] || null,
    };

    return NextResponse.json({
      periodo,
      fechas: dateRange,
      resumen,
      productos,
    });
  } catch (error) {
    console.error('GET /api/analytics/sales-by-product error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Error fetching analytics' },
      { status: 500 }
    );
  }
}
