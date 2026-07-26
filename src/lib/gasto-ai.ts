// Lectura de gastos con IA (Claude). La usan el escáner de la app (/api/gastos/foto)
// y el bot de WhatsApp (foto de factura). Extrae los datos; NO persiste nada.

export interface ItemFactura {
  nombre: string;
  cantidad: number;
  unidad: string;
  precio_unitario: number;
  precio_total: number;
}

export interface GastoExtraido {
  monto: number;
  fecha: string;
  comercio: string;
  tipo: string;
  descripcion: string;
  confianza: 'alta' | 'media' | 'baja';
  items: ItemFactura[]; // renglones de la factura (vacío si no es compra de productos)
}

// Devuelve el gasto detectado, o null si no hay nada para leer / la IA no pudo.
// Lanza si falta ANTHROPIC_API_KEY (el caller decide cómo avisar).
export async function extraerGasto(input: {
  image?: string;      // base64 (con o sin prefijo data:)
  mediaType?: string;
  texto?: string;
}): Promise<GastoExtraido | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY no configurada');
  if (!input.image && !input.texto?.trim()) return null;

  const hoy = new Date().toISOString().slice(0, 10);
  const model = process.env.ANTHROPIC_MODEL || 'claude-opus-4-8';

  const system =
    'Sos un asistente que extrae datos de comprobantes de gastos de una cafetería en Argentina. ' +
    'Devolvés SIEMPRE el JSON pedido. Montos en pesos argentinos como número entero (sin símbolos ni puntos de miles). ' +
    `Si no ves la fecha en el comprobante, usá ${hoy}. ` +
    'El "tipo" es la categoría del gasto (ej: Verdulería, Carnicería, Panadería, Lácteos, Almacén, Luz, Gas, Alquiler, Sueldos, Servicios, Limpieza, Envases, Mercadería). ' +
    'Elegí el tipo más adecuado según el comercio o el detalle.';

  const content: unknown[] = [];
  if (input.image) {
    const data = input.image.includes(',') ? input.image.split(',')[1] : input.image;
    content.push({
      type: 'image',
      source: { type: 'base64', media_type: input.mediaType || 'image/jpeg', data },
    });
  }
  content.push({
    type: 'text',
    text:
      (input.texto?.trim() ? `Texto del gasto: "${input.texto.trim()}". ` : '') +
      'Extraé el gasto de este comprobante/mensaje. Devolvé el JSON con: monto, fecha (YYYY-MM-DD), comercio, tipo y descripcion (breve). Indicá tu confianza. ' +
      'Si es una factura/ticket con detalle de productos comprados, listá cada renglón en "items" ' +
      '(nombre del producto, cantidad, unidad —kg/g/l/un/etc—, precio_unitario y precio_total en pesos enteros). ' +
      'Si no hay detalle de productos (ej: una boleta de luz), devolvé items como lista vacía [].',
  });

  const payload = {
    model,
    max_tokens: 2048,
    system,
    messages: [{ role: 'user', content }],
    output_config: {
      format: {
        type: 'json_schema',
        schema: {
          type: 'object',
          properties: {
            monto: { type: 'integer' },
            fecha: { type: 'string' },
            comercio: { type: 'string' },
            tipo: { type: 'string' },
            descripcion: { type: 'string' },
            confianza: { type: 'string', enum: ['alta', 'media', 'baja'] },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  nombre: { type: 'string' },
                  cantidad: { type: 'number' },
                  unidad: { type: 'string' },
                  precio_unitario: { type: 'integer' },
                  precio_total: { type: 'integer' },
                },
                required: ['nombre', 'cantidad', 'unidad', 'precio_unitario', 'precio_total'],
                additionalProperties: false,
              },
            },
          },
          required: ['monto', 'fecha', 'comercio', 'tipo', 'descripcion', 'confianza', 'items'],
          additionalProperties: false,
        },
      },
    },
  };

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
    const errText = await res.text().catch(() => '');
    console.error('Anthropic error', res.status, errText);
    return null;
  }

  const data = await res.json();
  if (data.stop_reason === 'refusal') return null;
  const textBlock = (data.content || []).find((b: { type: string }) => b.type === 'text');
  if (!textBlock?.text) return null;

  let parsed;
  try { parsed = JSON.parse(textBlock.text); } catch { return null; }

  const items: ItemFactura[] = Array.isArray(parsed.items)
    ? parsed.items
        .map((it: Record<string, unknown>): ItemFactura => ({
          nombre: String(it.nombre || '').trim(),
          cantidad: Number(it.cantidad) || 1,
          unidad: String(it.unidad || 'un').trim(),
          precio_unitario: Math.max(0, Math.round(Number(it.precio_unitario) || 0)),
          precio_total: Math.max(0, Math.round(Number(it.precio_total) || 0)),
        }))
        .filter((it: ItemFactura) => it.nombre)
    : [];

  return {
    monto: Math.max(0, Math.round(Number(parsed.monto) || 0)),
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(parsed.fecha) ? parsed.fecha : hoy,
    comercio: String(parsed.comercio || ''),
    tipo: String(parsed.tipo || 'Varios'),
    descripcion: String(parsed.descripcion || ''),
    confianza: (parsed.confianza as GastoExtraido['confianza']) || 'media',
    items,
  };
}
