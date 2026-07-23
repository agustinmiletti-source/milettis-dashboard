// Lee el "Resumen de cuenta" de Mercado Pago (PDF) con Claude y devuelve
// SOLO las salidas (gastos): pagos, transferencias enviadas, pago de servicio, etc.
// No persiste nada.

export interface MovimientoMP {
  fecha: string;        // YYYY-MM-DD
  descripcion: string;  // texto completo del movimiento
  destinatario: string; // a quién/qué (para agrupar por proveedor)
  monto: number;        // positivo (valor absoluto del egreso)
  id: string;           // ID de operación (para no duplicar)
}

export async function extraerMovimientosMP(pdfBase64: string): Promise<MovimientoMP[] | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY no configurada');

  const model = process.env.ANTHROPIC_MODEL || 'claude-opus-4-8';
  const data = pdfBase64.includes(',') ? pdfBase64.split(',')[1] : pdfBase64;

  const system =
    'Extraés movimientos de un resumen de cuenta de Mercado Pago (Argentina). ' +
    'Devolvés SIEMPRE el JSON pedido. Incluí SOLO los movimientos de SALIDA (dinero que sale, valor negativo): ' +
    'pagos, "Pago con QR", "Pago de servicio", "Pago SUBE", "Transferencia enviada", compras, retiros. ' +
    'EXCLUÍ las entradas (valor positivo): "Liquidación de dinero", "Transferencia recibida", "Rendimientos", ingresos. ' +
    'Para cada salida: monto es el valor ABSOLUTO como entero (sin signo, sin símbolos ni puntos de miles). ' +
    'destinatario es el nombre/comercio al que se le pagó (lo que sigue al concepto; ej de "Transferencia enviada Verduleria" -> "Verduleria"). ' +
    'id es el "ID de la operación". fecha en formato YYYY-MM-DD.';

  const payload = {
    model,
    max_tokens: 16000,
    system,
    messages: [{
      role: 'user',
      content: [
        { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } },
        { type: 'text', text: 'Extraé todas las salidas (gastos) de este resumen de cuenta. No omitas ninguna.' },
      ],
    }],
    output_config: {
      format: {
        type: 'json_schema',
        schema: {
          type: 'object',
          properties: {
            movimientos: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  fecha: { type: 'string' },
                  descripcion: { type: 'string' },
                  destinatario: { type: 'string' },
                  monto: { type: 'integer' },
                  id: { type: 'string' },
                },
                required: ['fecha', 'descripcion', 'destinatario', 'monto', 'id'],
                additionalProperties: false,
              },
            },
          },
          required: ['movimientos'],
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
    console.error('Anthropic MP error', res.status, errText);
    return null;
  }

  const d = await res.json();
  if (d.stop_reason === 'refusal') return null;
  const textBlock = (d.content || []).find((b: { type: string }) => b.type === 'text');
  if (!textBlock?.text) return null;

  let parsed;
  try { parsed = JSON.parse(textBlock.text); } catch { return null; }
  const movs = Array.isArray(parsed.movimientos) ? parsed.movimientos : [];

  const hoy = new Date().toISOString().slice(0, 10);
  return movs
    .map((m: Record<string, unknown>): MovimientoMP => ({
      fecha: /^\d{4}-\d{2}-\d{2}$/.test(String(m.fecha)) ? String(m.fecha) : hoy,
      descripcion: String(m.descripcion || ''),
      destinatario: String(m.destinatario || '').trim(),
      monto: Math.abs(Math.round(Number(m.monto) || 0)),
      id: String(m.id || ''),
    }))
    .filter((m: MovimientoMP) => m.monto > 0);
}
