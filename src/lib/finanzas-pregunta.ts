// Intérprete de la pregunta de finanzas. El modelo de lenguaje SOLO traduce la
// pregunta a una de las métricas del catálogo cerrado y a un rango de fechas.
// Nunca escribe SQL, nunca ve datos del negocio y nunca produce la cifra: eso lo
// hace src/lib/finanzas-metricas.ts con las filas que trae el endpoint.
import { z } from 'zod';

export const METRICAS = [
  'unidades_producto',
  'productos_mas_vendidos',
  'facturacion',
  'tickets',
  'gastos',
  'resultado',
  'equilibrio',
  'comparacion',
] as const;

export type MetricaId = (typeof METRICAS)[number];

export const METRICAS_BASE_COMPARACION = ['facturacion', 'unidades_producto', 'gastos', 'resultado'] as const;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

const fechaSchema = z.string().regex(FECHA, 'fecha inválida');

const consultaSchema = z.object({
  metrica: z.enum(METRICAS),
  producto: z.string().trim().max(60).optional(),
  orden: z.enum(['unidades', 'facturacion']).optional(),
  limite: z.number().int().min(1).max(20).optional(),
  desde: fechaSchema,
  hasta: fechaSchema,
  metricaBase: z.enum(METRICAS_BASE_COMPARACION).optional(),
  desdeComparacion: fechaSchema.optional(),
  hastaComparacion: fechaSchema.optional(),
});

export type ConsultaPregunta = z.infer<typeof consultaSchema>;

const respuestaSchema = z.object({
  metrica: z.enum([...METRICAS, 'fuera_de_catalogo']),
  producto: z.string().max(60).optional(),
  orden: z.enum(['unidades', 'facturacion']).optional(),
  limite: z.number().int().min(1).max(20).optional(),
  desde: z.string().optional(),
  hasta: z.string().optional(),
  metricaBase: z.enum(METRICAS_BASE_COMPARACION).optional(),
  desdeComparacion: z.string().optional(),
  hastaComparacion: z.string().optional(),
  motivo: z.string().max(200).optional(),
});

export type Interpretacion =
  | { tipo: 'consulta'; consulta: ConsultaPregunta }
  | { tipo: 'fuera_de_catalogo'; motivo: string }
  | { tipo: 'error'; mensaje: string };

// Anclas de fecha en hora de Argentina. Se le pasan al modelo para que no sume
// ni reste días por su cuenta (los modelos se equivocan en aritmética de fechas)
// y se revalidan al recibir la respuesta.
function argentinaNow(): Date {
  const now = new Date();
  return new Date(now.toLocaleString('en-US', { timeZone: 'America/Argentina/Buenos_Aires' }));
}

function iso(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function fechasDeReferencia() {
  const hoy = argentinaNow();
  const ayer = new Date(hoy);
  ayer.setDate(ayer.getDate() - 1);

  const inicioSemana = new Date(hoy);
  // Semana que arranca el lunes.
  const dia = (hoy.getDay() + 6) % 7;
  inicioSemana.setDate(inicioSemana.getDate() - dia);

  const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
  const inicioMesPasado = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  const finMesPasado = new Date(hoy.getFullYear(), hoy.getMonth(), 0);
  const inicioAnio = new Date(hoy.getFullYear(), 0, 1);

  const meses: { mes: string; desde: string; hasta: string }[] = [];
  for (let i = 0; i < 6; i += 1) {
    const inicio = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    const fin = new Date(hoy.getFullYear(), hoy.getMonth() - i + 1, 0);
    meses.push({
      mes: `${inicio.getFullYear()}-${String(inicio.getMonth() + 1).padStart(2, '0')}`,
      desde: iso(inicio),
      hasta: iso(fin),
    });
  }

  return {
    hoy: iso(hoy),
    ayer: iso(ayer),
    inicioSemana: iso(inicioSemana),
    inicioMes: iso(inicioMes),
    finMes: iso(finMes),
    inicioMesPasado: iso(inicioMesPasado),
    finMesPasado: iso(finMesPasado),
    inicioAnio: iso(inicioAnio),
    meses,
  };
}

function rangoValido(desde: string, hasta: string): boolean {
  if (!FECHA.test(desde) || !FECHA.test(hasta)) return false;
  if (desde > hasta) return false;
  const anios = (new Date(hasta).getTime() - new Date(desde).getTime()) / (365 * 24 * 3600 * 1000);
  return anios <= 5;
}

const CATALOGO = `Métricas disponibles (elegí exactamente una):

- unidades_producto: cuántas unidades se vendieron de un producto o grupo de productos (ej: "cuántas viandas se vendieron", "cuántos cafés"). Requiere "producto" con la palabra del usuario tal cual ("viandas", "café", "empanadas").
- productos_mas_vendidos: ranking de productos. Usá "orden": "unidades" (default) o "facturacion", y "limite" (1 a 20, default 5).
- facturacion: cuánto se facturó en el período, con desglose local/online.
- tickets: cuántas ventas hubo y el ticket promedio.
- gastos: cuánto se gastó y en qué categorías. Ojo: los gastos se cargan por mes, no por día.
- resultado: ingresos menos gastos del período, con margen.
- equilibrio: margen de contribución y punto de equilibrio del período.
- comparacion: compara una métrica entre dos períodos. Requiere "metricaBase" (facturacion | unidades_producto | gastos | resultado) y el rango de comparación en "desdeComparacion"/"hastaComparacion". Si la métrica base es unidades_producto, requiere "producto".
- fuera_de_catalogo: la pregunta no se puede responder con ninguna de las anteriores (temas sin relación, proyecciones, datos de otras personas, preguntas que necesitan datos que no existen). Usá esta opción en lugar de aproximar.`;

function systemPrompt(ref: ReturnType<typeof fechasDeReferencia>) {
  return [
    'Traducís preguntas de un dueño de cafetería en Argentina a UNA consulta de un catálogo cerrado.',
    'Devolvés SIEMPRE el JSON pedido, sin explicaciones fuera del JSON.',
    'No inventás números, no calculás totales, no escribís SQL: solo elegís métrica y fechas.',
    'Todo rango va en fechas ISO (YYYY-MM-DD) e incluye los dos extremos.',
    '',
    CATALOGO,
    '',
    'Anclas de fecha (usá estas, no calcules):',
    `- hoy: ${ref.hoy}`,
    `- ayer: ${ref.ayer}`,
    `- esta semana: ${ref.inicioSemana} a ${ref.hoy}`,
    `- este mes: ${ref.inicioMes} a ${ref.finMes}`,
    `- mes pasado: ${ref.inicioMesPasado} a ${ref.finMesPasado}`,
    `- este año: ${ref.inicioAnio} a ${ref.hoy}`,
    `- últimos meses: ${ref.meses.map(m => `${m.mes} = ${m.desde} a ${m.hasta}`).join(' | ')}`,
    '',
    'Reglas de interpretación:',
    '- Si la pregunta no dice período, usá este mes.',
    '- "el mes pasado", "marzo", "la semana pasada" se resuelven con las anclas o con los últimos meses listados.',
    '- Si nombra un mes sin año, usá el año del ancla más cercana.',
    '- Si pide comparar ("comparame", "contra", "versus", "vs"), usá "comparacion"; el período principal va en desde/hasta y el otro en desdeComparacion/hastaComparacion.',
    '- "viandas", "vianda" van como producto: "viandas". Copiá la palabra del usuario.',
    '- Si la pregunta mezcla dos pedidos o es ambigua, elegí la métrica que responda lo principal.',
  ].join('\n');
}

const JSON_SCHEMA = {
  type: 'object',
  properties: {
    metrica: { type: 'string', enum: [...METRICAS, 'fuera_de_catalogo'] },
    producto: { type: 'string' },
    orden: { type: 'string', enum: ['unidades', 'facturacion'] },
    limite: { type: 'integer' },
    desde: { type: 'string' },
    hasta: { type: 'string' },
    metricaBase: { type: 'string', enum: [...METRICAS_BASE_COMPARACION] },
    desdeComparacion: { type: 'string' },
    hastaComparacion: { type: 'string' },
    motivo: { type: 'string' },
  },
  required: ['metrica'],
  additionalProperties: false,
} as const;

export async function interpretarPregunta(pregunta: string): Promise<Interpretacion> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return {
      tipo: 'error',
      mensaje: 'Falta configurar ANTHROPIC_API_KEY para poder interpretar preguntas.',
    };
  }

  const limpia = pregunta.trim();
  if (!limpia) return { tipo: 'fuera_de_catalogo', motivo: 'La pregunta está vacía.' };

  const ref = fechasDeReferencia();
  const model = process.env.ANTHROPIC_MODEL || 'claude-opus-4-8';

  const payload = {
    model,
    max_tokens: 512,
    system: systemPrompt(ref),
    messages: [{ role: 'user', content: `Pregunta: ${limpia}` }],
    output_config: { format: { type: 'json_schema', schema: JSON_SCHEMA } },
  };

  let raw: unknown;
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      console.error('Anthropic pregunta error', res.status, await res.text().catch(() => ''));
      return { tipo: 'error', mensaje: 'No se pudo interpretar la pregunta. Probá de nuevo.' };
    }

    const data = await res.json();
    if (data.stop_reason === 'refusal') {
      return { tipo: 'fuera_de_catalogo', motivo: 'No puedo responder esa pregunta con los datos de finanzas.' };
    }

    const textBlock = (data.content || []).find((b: { type: string }) => b.type === 'text');
    if (!textBlock?.text) {
      return { tipo: 'error', mensaje: 'La interpretación vino vacía. Probá de nuevo.' };
    }

    raw = JSON.parse(textBlock.text);
  } catch (error) {
    console.error('interpretarPregunta error', error);
    return { tipo: 'error', mensaje: 'No se pudo interpretar la pregunta. Probá de nuevo.' };
  }

  const parsed = respuestaSchema.safeParse(raw);
  if (!parsed.success) {
    return { tipo: 'fuera_de_catalogo', motivo: 'No entendí qué dato necesitás de finanzas.' };
  }

  const respuesta = parsed.data;

  if (respuesta.metrica === 'fuera_de_catalogo') {
    return {
      tipo: 'fuera_de_catalogo',
      motivo: respuesta.motivo?.trim() || 'Esa pregunta no se responde con los datos de finanzas.',
    };
  }

  const desde = respuesta.desde || ref.inicioMes;
  const hasta = respuesta.hasta || ref.hoy;

  if (!rangoValido(desde, hasta)) {
    return { tipo: 'fuera_de_catalogo', motivo: 'El período que entendí no es válido. Probá con un mes o una fecha concreta.' };
  }

  if (respuesta.metrica === 'unidades_producto' && !respuesta.producto?.trim()) {
    return { tipo: 'fuera_de_catalogo', motivo: '¿De qué producto querés el dato?' };
  }

  if (respuesta.metrica === 'comparacion') {
    const base = respuesta.metricaBase;
    const desdeComparacion = respuesta.desdeComparacion;
    const hastaComparacion = respuesta.hastaComparacion;

    if (!base) {
      return { tipo: 'fuera_de_catalogo', motivo: '¿Qué querés comparar entre los dos períodos?' };
    }
    if (!desdeComparacion || !hastaComparacion || !rangoValido(desdeComparacion, hastaComparacion)) {
      return { tipo: 'fuera_de_catalogo', motivo: '¿Contra qué período querés comparar?' };
    }
    if (base === 'unidades_producto' && !respuesta.producto?.trim()) {
      return { tipo: 'fuera_de_catalogo', motivo: '¿De qué producto querés la comparación?' };
    }

    return {
      tipo: 'consulta',
      consulta: {
        metrica: 'comparacion',
        metricaBase: base,
        producto: respuesta.producto?.trim() || undefined,
        desde,
        hasta,
        desdeComparacion,
        hastaComparacion,
      },
    };
  }

  return {
    tipo: 'consulta',
    consulta: {
      metrica: respuesta.metrica,
      producto: respuesta.producto?.trim() || undefined,
      orden: respuesta.orden,
      limite: respuesta.limite,
      desde,
      hasta,
    },
  };
}
