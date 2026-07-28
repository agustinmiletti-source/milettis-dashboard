// Lee una captura de un reporte de ingresos externos (PedidosYa / Tienda Nube)
// con Claude y devuelve el monto neto + el efectivo cobrado por fuera de la app.
// No persiste nada.

export interface IngresoExtraido {
  canal: string;        // 'PedidosYa' | 'Tienda Nube' (u otro detectado)
  mes: string;          // YYYY-MM
  neto: number;         // lo que te depositan (Total de la liquidación / total del período)
  efectivo: number;     // "Ventas con pago por fuera de la app ya cobradas" (0 si no aplica)
  descripcion: string;
  confianza: 'alta' | 'media' | 'baja';
}

export async function extraerIngreso(input: { image?: string; mediaType?: string }): Promise<IngresoExtraido | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY no configurada');
  if (!input.image) return null;

  const hoy = new Date().toISOString().slice(0, 7);
  const model = process.env.ANTHROPIC_MODEL || 'claude-opus-4-8';

  const system =
    'Extraés el ingreso de una captura de un reporte de ventas externas de una cafetería en Argentina ' +
    '(PedidosYa o Tienda Nube). Devolvés SIEMPRE el JSON pedido. Montos en pesos argentinos como entero ' +
    '(sin símbolos ni puntos de miles; ignorá los decimales). ' +
    'Identificá el canal: "PedidosYa" o "Tienda Nube". ' +
    'PedidosYa (liquidación): "neto" = el renglón "Total" (lo que te deposita PedidosYa, ya con comisiones/impuestos descontados); ' +
    '"efectivo" = el valor ABSOLUTO del renglón "Ventas con pago por fuera de la aplicación ya cobradas" (0 si no está). ' +
    'Tienda Nube: "neto" = el total del período; "efectivo" = 0. ' +
    `El "mes" en formato YYYY-MM según el período del reporte; si no se ve, usá ${hoy}.`;

  const data = input.image.includes(',') ? input.image.split(',')[1] : input.image;
  const payload = {
    model,
    max_tokens: 1024,
    system,
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: input.mediaType || 'image/jpeg', data } },
        { type: 'text', text: 'Extraé el ingreso de esta captura. Devolvé canal, mes (YYYY-MM), neto, efectivo y una descripción breve. Indicá tu confianza.' },
      ],
    }],
    output_config: {
      format: {
        type: 'json_schema',
        schema: {
          type: 'object',
          properties: {
            canal: { type: 'string' },
            mes: { type: 'string' },
            neto: { type: 'integer' },
            efectivo: { type: 'integer' },
            descripcion: { type: 'string' },
            confianza: { type: 'string', enum: ['alta', 'media', 'baja'] },
          },
          required: ['canal', 'mes', 'neto', 'efectivo', 'descripcion', 'confianza'],
          additionalProperties: false,
        },
      },
    },
  };

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) { console.error('Anthropic ingreso error', res.status, await res.text().catch(() => '')); return null; }

  const d = await res.json();
  if (d.stop_reason === 'refusal') return null;
  const textBlock = (d.content || []).find((b: { type: string }) => b.type === 'text');
  if (!textBlock?.text) return null;

  let parsed;
  try { parsed = JSON.parse(textBlock.text); } catch { return null; }

  return {
    canal: String(parsed.canal || '').trim() || 'Otros',
    mes: /^\d{4}-\d{2}$/.test(parsed.mes) ? parsed.mes : hoy,
    neto: Math.max(0, Math.round(Number(parsed.neto) || 0)),
    efectivo: Math.max(0, Math.round(Number(parsed.efectivo) || 0)),
    descripcion: String(parsed.descripcion || ''),
    confianza: (parsed.confianza as IngresoExtraido['confianza']) || 'media',
  };
}
