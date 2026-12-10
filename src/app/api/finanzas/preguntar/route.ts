import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import {
  formatearCantidad,
  formatearPesos,
  mesesEnRango,
  rankingProductos,
  resumenGastos,
  resumenProducto,
  resumenResultado,
  resumenVentas,
  type GastoRow,
  type VentaRow,
} from '@/lib/finanzas-metricas';
import {
  fechasDeReferencia,
  interpretarPregunta,
  type ConsultaPregunta,
} from '@/lib/finanzas-pregunta';

// Las ventas de estas categorías ya están en la tabla `ventas`: si se sumaran
// también desde ingresos_mensuales, el resultado se contaría dos veces.
const SALES_CATEGORIES = ['Ventas en Local', 'Ventas Online'];

type SupabaseLike = { from: (table: string) => any };

type Detalle = { etiqueta: string; valor: string };

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

function formatearFecha(fecha: string) {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  if (!anio || !mes || !dia) return fecha;
  return `${dia} de ${MESES[mes - 1]} de ${anio}`;
}

function formatearRango(desde: string, hasta: string) {
  if (desde === hasta) return `el ${formatearFecha(desde)}`;
  return `del ${formatearFecha(desde)} al ${formatearFecha(hasta)}`;
}

function formatearMeses(meses: string[]) {
  const legibles = meses.map(m => {
    const [anio, mes] = m.split('-').map(Number);
    return `${MESES[mes - 1]} de ${anio}`;
  });
  if (legibles.length === 0) return 'el período';
  if (legibles.length === 1) return legibles[0];
  return `${legibles.slice(0, -1).join(', ')} y ${legibles[legibles.length - 1]}`;
}

async function fetchVentas(supabase: SupabaseLike, negocioId: number, desde: string, hasta: string): Promise<VentaRow[]> {
  const pageSize = 1000;
  const rows: VentaRow[] = [];
  let from = 0;

  // hasta es inclusivo para el usuario: sumamos un día para el `lt`.
  const finExclusivo = new Date(`${hasta}T00:00:00`);
  finExclusivo.setDate(finExclusivo.getDate() + 1);
  const finIso = finExclusivo.toISOString().slice(0, 10);

  while (true) {
    const { data, error } = await supabase
      .from('ventas')
      .select('fecha_venta, monto_total, canal, items')
      .eq('negocio_id', negocioId)
      .gte('fecha_venta', desde)
      .lt('fecha_venta', finIso)
      .order('fecha_venta', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) throw error;

    rows.push(...((data || []) as VentaRow[]));
    if (!data || data.length < pageSize) break;
    from += pageSize;
  }

  return rows;
}

async function fetchIngresos(supabase: SupabaseLike, negocioId: number, meses: string[]) {
  if (meses.length === 0) return 0;

  const { data, error } = await supabase
    .from('ingresos_mensuales')
    .select('mes, monto, ingresos_categorias(nombre)')
    .eq('negocio_id', negocioId)
    .gte('mes', meses[0])
    .lte('mes', meses[meses.length - 1]);

  if (error) throw error;

  const mesesSet = new Set(meses);
  let total = 0;
  for (const fila of data || []) {
    if (!mesesSet.has(fila.mes)) continue;
    const categoria = fila.ingresos_categorias as { nombre?: string } | null;
    if (categoria?.nombre && SALES_CATEGORIES.includes(categoria.nombre)) continue;
    total += fila.monto || 0;
  }
  return total;
}

async function fetchGastos(supabase: SupabaseLike, negocioId: number, meses: string[]): Promise<GastoRow[]> {
  if (meses.length === 0) return [];

  const { data, error } = await supabase
    .from('gastos_mensuales')
    .select('mes, monto, gastos_categorias(nombre, tipo)')
    .eq('negocio_id', negocioId)
    .gte('mes', meses[0])
    .lte('mes', meses[meses.length - 1]);

  if (error) throw error;

  const mesesSet = new Set(meses);
  return (data || [])
    .filter((fila: any) => mesesSet.has(fila.mes))
    .map((fila: any) => {
      const categoria = fila.gastos_categorias as { nombre?: string; tipo?: string } | null;
      return {
        mes: fila.mes,
        monto: fila.monto || 0,
        categoria: categoria?.nombre || 'Otros',
        tipo: categoria?.tipo === 'fijo' ? 'fijo' : 'variable',
      } satisfies GastoRow;
    });
}

type ResultadoMetrica = { respuesta: string; detalle: Detalle[] };

function responderProducto(ventas: VentaRow[], producto: string, desde: string, hasta: string): ResultadoMetrica {
  const resumen = resumenProducto(ventas, producto);
  const rango = formatearRango(desde, hasta);

  if (resumen.sinCoincidencias) {
    const disponibles = resumen.disponibles.slice(0, 12);
    const listado = disponibles.length > 0
      ? ` En ese período se vendieron: ${disponibles.join(', ')}.`
      : ' En ese período no hay ventas cargadas en la app.';
    return {
      respuesta: `No encontré ventas de «${producto}» ${rango}.${listado}`,
      detalle: disponibles.length > 0 ? [{ etiqueta: 'Productos con ventas', valor: disponibles.join(', ') }] : [],
    };
  }

  const nombres = resumen.productos.map(p => p.nombre).join(', ');
  const canales: string[] = [];
  if (resumen.porCanal.local > 0) canales.push(`${formatearCantidad(resumen.porCanal.local)} en local`);
  if (resumen.porCanal.online > 0) canales.push(`${formatearCantidad(resumen.porCanal.online)} online`);

  const detalle: Detalle[] = [
    { etiqueta: 'Unidades', valor: formatearCantidad(resumen.unidades) },
    { etiqueta: 'Facturado', valor: formatearPesos(resumen.facturacion) },
    { etiqueta: 'Productos contados', valor: nombres },
  ];
  if (resumen.topDia) {
    detalle.push({ etiqueta: 'Mejor día', valor: `${formatearFecha(resumen.topDia.fecha)} (${formatearCantidad(resumen.topDia.unidades)})` });
  }

  const reparto = canales.length > 0 ? `, ${canales.join(' y ')}` : '';
  return {
    respuesta:
      `Se vendieron ${formatearCantidad(resumen.unidades)} de «${producto}» ${rango} ` +
      `(${formatearPesos(resumen.facturacion)}${reparto}). Conté: ${nombres}.`,
    detalle,
  };
}

function responderRanking(
  ventas: VentaRow[],
  desde: string,
  hasta: string,
  orden: 'unidades' | 'facturacion',
  limite: number
): ResultadoMetrica | { sinDatos: true; respuesta: string; detalle: Detalle[] } {
  const ranking = rankingProductos(ventas, orden, limite);
  const rango = formatearRango(desde, hasta);

  if (ranking.length === 0) {
    return {
      sinDatos: true,
      respuesta: `No hay ventas con productos cargados ${rango}.`,
      detalle: [],
    };
  }

  const criterio = orden === 'facturacion' ? 'facturados' : 'vendidos';
  const lineas = ranking.map((p, indice) =>
    `${indice + 1}. ${p.nombre}: ${formatearCantidad(p.unidades)} unidades (${formatearPesos(p.facturacion)})`
  );

  return {
    respuesta: `Los productos más ${criterio} ${rango}: ${lineas.join('. ')}.`,
    detalle: ranking.map(p => ({
      etiqueta: p.nombre,
      valor: `${formatearCantidad(p.unidades)} u. · ${formatearPesos(p.facturacion)}`,
    })),
  };
}

async function responderConsulta(
  supabase: SupabaseLike,
  negocioId: number,
  consulta: ConsultaPregunta
): Promise<ResultadoMetrica> {
  const { desde, hasta, metrica } = consulta;
  const ventas = await fetchVentas(supabase, negocioId, desde, hasta);
  const rango = formatearRango(desde, hasta);

  switch (metrica) {
    case 'unidades_producto':
      return responderProducto(ventas, consulta.producto || '', desde, hasta);

    case 'productos_mas_vendidos':
      return responderRanking(
        ventas,
        desde,
        hasta,
        consulta.orden === 'facturacion' ? 'facturacion' : 'unidades',
        consulta.limite || 5
      );

    case 'facturacion': {
      const resumen = resumenVentas(ventas);
      return {
        respuesta:
          `Facturaste ${formatearPesos(resumen.facturacion)} ${rango} ` +
          `(${formatearPesos(resumen.porCanal.local)} en local y ${formatearPesos(resumen.porCanal.online)} online).`,
        detalle: [
          { etiqueta: 'Total', valor: formatearPesos(resumen.facturacion) },
          { etiqueta: 'Local', valor: formatearPesos(resumen.porCanal.local) },
          { etiqueta: 'Online', valor: formatearPesos(resumen.porCanal.online) },
        ],
      };
    }

    case 'tickets': {
      const resumen = resumenVentas(ventas);
      return {
        respuesta:
          `Hubo ${formatearCantidad(resumen.tickets)} ventas ${rango} por ${formatearPesos(resumen.facturacion)}. ` +
          `Ticket promedio: ${formatearPesos(resumen.ticketPromedio)}.`,
        detalle: [
          { etiqueta: 'Ventas', valor: formatearCantidad(resumen.tickets) },
          { etiqueta: 'Facturado', valor: formatearPesos(resumen.facturacion) },
          { etiqueta: 'Ticket promedio', valor: formatearPesos(resumen.ticketPromedio) },
        ],
      };
    }

    case 'gastos': {
      const meses = mesesEnRango(desde, hasta);
      const gastos = await fetchGastos(supabase, negocioId, meses);
      const resumen = resumenGastos(gastos);
      const periodo = formatearMeses(meses);

      if (resumen.total === 0) {
        return {
          respuesta: `No hay gastos cargados en ${periodo}.`,
          detalle: [],
        };
      }

      const top = resumen.categorias.slice(0, 5);
      return {
        respuesta:
          `Gastaste ${formatearPesos(resumen.total)} en ${periodo} ` +
          `(${formatearPesos(resumen.fijos)} fijos y ${formatearPesos(resumen.variables)} variables). ` +
          `Lo más pesado: ${top.map(c => `${c.nombre} ${formatearPesos(c.total)}`).join(', ')}.`,
        detalle: top.map(c => ({ etiqueta: c.nombre, valor: formatearPesos(c.total) })),
      };
    }

    case 'resultado': {
      const meses = mesesEnRango(desde, hasta);
      const [ingresosMensuales, gastos] = await Promise.all([
        fetchIngresos(supabase, negocioId, meses),
        fetchGastos(supabase, negocioId, meses),
      ]);
      const ventasResumen = resumenVentas(ventas);
      const ingresos = ventasResumen.facturacion + ingresosMensuales;
      const gastosResumen = resumenGastos(gastos);
      const resumen = resumenResultado(ingresos, gastosResumen.total);
      const periodo = formatearMeses(meses);

      return {
        respuesta:
          `Resultado de ${periodo}: ${formatearPesos(resumen.resultado)} ` +
          `(margen ${formatearCantidad(resumen.margenPct)} %). ` +
          `Ingresos ${formatearPesos(ingresos)} − gastos ${formatearPesos(gastosResumen.total)}.`,
        detalle: [
          { etiqueta: 'Ingresos', valor: formatearPesos(ingresos) },
          { etiqueta: 'Gastos', valor: formatearPesos(gastosResumen.total) },
          { etiqueta: 'Resultado', valor: formatearPesos(resumen.resultado) },
          { etiqueta: 'Margen', valor: `${formatearCantidad(resumen.margenPct)} %` },
        ],
      };
    }

    case 'equilibrio': {
      const meses = mesesEnRango(desde, hasta);
      const [ingresosMensuales, gastos] = await Promise.all([
        fetchIngresos(supabase, negocioId, meses),
        fetchGastos(supabase, negocioId, meses),
      ]);
      const ingresos = resumenVentas(ventas).facturacion + ingresosMensuales;
      const gastosResumen = resumenGastos(gastos);
      const margenContribucion = ingresos - gastosResumen.variables;
      const margenPct = ingresos > 0 ? (margenContribucion / ingresos) * 100 : 0;
      const puntoEquilibrio = margenPct > 0 ? gastosResumen.fijos / (margenPct / 100) : 0;
      const periodo = formatearMeses(meses);

      return {
        respuesta:
          `Margen de contribución de ${periodo}: ${formatearCantidad(Math.round(margenPct))} % ` +
          `(${formatearPesos(margenContribucion)}). ` +
          `Punto de equilibrio: ${formatearPesos(Math.round(puntoEquilibrio))} de facturación; ` +
          `facturaste ${formatearPesos(ingresos)}.`,
        detalle: [
          { etiqueta: 'Margen de contribución', valor: `${formatearCantidad(Math.round(margenPct))} %` },
          { etiqueta: 'Punto de equilibrio', valor: formatearPesos(Math.round(puntoEquilibrio)) },
          { etiqueta: 'Facturado', valor: formatearPesos(ingresos) },
        ],
      };
    }

    case 'comparacion': {
      const base = consulta.metricaBase;
      const desdeComparacion = consulta.desdeComparacion || desde;
      const hastaComparacion = consulta.hastaComparacion || hasta;

      if (!base) {
        return { respuesta: 'No entendí qué querés comparar entre los dos períodos.', detalle: [] };
      }

      const comparar = async (desdeA: string, hastaA: string) => {
        const ventasA = desdeA === desde && hastaA === hasta
          ? ventas
          : await fetchVentas(supabase, negocioId, desdeA, hastaA);

        if (base === 'facturacion') return resumenVentas(ventasA).facturacion;
        if (base === 'unidades_producto') return resumenProducto(ventasA, consulta.producto || '').unidades;

        const mesesA = mesesEnRango(desdeA, hastaA);
        const [ingresosMensualesA, gastosA] = await Promise.all([
          fetchIngresos(supabase, negocioId, mesesA),
          fetchGastos(supabase, negocioId, mesesA),
        ]);
        const ingresosA = resumenVentas(ventasA).facturacion + ingresosMensualesA;
        const gastosTotalA = resumenGastos(gastosA).total;
        return base === 'gastos' ? gastosTotalA : ingresosA - gastosTotalA;
      };

      const valorA = await comparar(desde, hasta);
      const valorB = await comparar(desdeComparacion, hastaComparacion);

      const format = base === 'unidades_producto' ? formatearCantidad : formatearPesos;
      const diferencia = valorA - valorB;
      const variacion = valorB !== 0 ? (diferencia / Math.abs(valorB)) * 100 : 0;
      const signo = diferencia > 0 ? '+' : '';

      const nombreBase = {
        facturacion: 'Facturación',
        unidades_producto: `Unidades de «${consulta.producto || ''}»`,
        gastos: 'Gastos',
        resultado: 'Resultado',
      }[base];

      return {
        respuesta:
          `${nombreBase}: ${formatearRango(desde, hasta)} ${format(valorA)} contra ` +
          `${formatearRango(desdeComparacion, hastaComparacion)} ${format(valorB)} ` +
          `(${signo}${format(Math.round(diferencia))}, ${signo}${formatearCantidad(Math.round(variacion))} %).`,
        detalle: [
          { etiqueta: formatearRango(desde, hasta), valor: format(valorA) },
          { etiqueta: formatearRango(desdeComparacion, hastaComparacion), valor: format(valorB) },
          { etiqueta: 'Diferencia', valor: `${signo}${format(Math.round(diferencia))}` },
        ],
      };
    }

    default:
      return { respuesta: 'Esa métrica todavía no está disponible.', detalle: [] };
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();

    let pregunta = '';
    try {
      const body = await req.json();
      pregunta = String(body?.pregunta ?? '').slice(0, 300);
    } catch {
      return NextResponse.json({ error: 'Falta la pregunta' }, { status: 400 });
    }

    if (!pregunta.trim()) {
      return NextResponse.json({ error: 'Falta la pregunta' }, { status: 400 });
    }

    const interpretacion = await interpretarPregunta(pregunta);

    if (interpretacion.tipo === 'error') {
      return NextResponse.json({ error: interpretacion.mensaje }, { status: 503 });
    }

    if (interpretacion.tipo === 'fuera_de_catalogo') {
      return NextResponse.json({
        pregunta,
        fueraDeCatalogo: true,
        respuesta: interpretacion.motivo,
        detalle: [],
      });
    }

    const resultado = await responderConsulta(supabase, negocioId, interpretacion.consulta);
    const ref = fechasDeReferencia();

    return NextResponse.json({
      pregunta,
      metrica: interpretacion.consulta.metrica,
      desde: interpretacion.consulta.desde,
      hasta: interpretacion.consulta.hasta,
      respuesta: resultado.respuesta,
      detalle: resultado.detalle,
      generado: ref.hoy,
    });
  } catch (error) {
    console.error('POST /api/finanzas/preguntar error:', error);
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }
}
