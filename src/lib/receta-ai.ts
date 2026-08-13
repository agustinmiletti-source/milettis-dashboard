// Lee una foto de una receta (manuscrita o impresa) con Claude y devuelve
// nombre, ingredientes con cantidades y cuánto rinde. No persiste nada.

export interface IngRecetaAI { nombre: string; cantidad: number; unidad: string; }
export interface RecetaExtraida {
  nombre: string;
  categoria: string;        // sugerencia (ej: "Masas", "Facturas")
  rinde_cantidad: number;   // cuántas unidades salen
  rinde_unidad: string;     // "facturas", "unidades", "panes"…
  ingredientes: IngRecetaAI[];
  confianza: 'alta' | 'media' | 'baja';
}

export async function extraerReceta(input: { image?: string; mediaType?: string }): Promise<RecetaExtraida | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY no configurada');
  if (!input.image) return null;

  const model = process.env.ANTHROPIC_MODEL || 'claude-opus-4-8';
  const data = input.image.includes(',') ? input.image.split(',')[1] : input.image;

  const system =
    'Extraés una receta de repostería/panadería sin TACC de una foto (puede ser manuscrita). ' +
    'Devolvés SIEMPRE el JSON pedido. Para cada ingrediente: nombre, cantidad (número) y unidad (g, kg, ml, l, unidad). ' +
    'Convertí fracciones a decimal. "rinde_cantidad" = cuántas unidades salen de la receta (ej: "salen 6 facturas" → 6); ' +
    'si no lo dice, poné 1. "rinde_unidad" = qué unidades salen (ej: "facturas", "panes", "unidades"). ' +
    'Sugerí una "categoria" (ej: Masas, Facturas, Panes, Budines). No inventes ingredientes que no estén en la foto.';

  const payload = {
    model,
    max_tokens: 2048,
    system,
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: input.mediaType || 'image/jpeg', data } },
        { type: 'text', text: 'Extraé esta receta: nombre, ingredientes (con cantidad y unidad), cuánto rinde y una categoría sugerida.' },
      ],
    }],
    output_config: {
      format: {
        type: 'json_schema',
        schema: {
          type: 'object',
          properties: {
            nombre: { type: 'string' },
            categoria: { type: 'string' },
            rinde_cantidad: { type: 'number' },
            rinde_unidad: { type: 'string' },
            ingredientes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  nombre: { type: 'string' },
                  cantidad: { type: 'number' },
                  unidad: { type: 'string' },
                },
                required: ['nombre', 'cantidad', 'unidad'],
                additionalProperties: false,
              },
            },
            confianza: { type: 'string', enum: ['alta', 'media', 'baja'] },
          },
          required: ['nombre', 'categoria', 'rinde_cantidad', 'rinde_unidad', 'ingredientes', 'confianza'],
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
  if (!res.ok) { console.error('Anthropic receta error', res.status, await res.text().catch(() => '')); return null; }

  const d = await res.json();
  if (d.stop_reason === 'refusal') return null;
  const textBlock = (d.content || []).find((b: { type: string }) => b.type === 'text');
  if (!textBlock?.text) return null;

  let parsed;
  try { parsed = JSON.parse(textBlock.text); } catch { return null; }

  const ingredientes: IngRecetaAI[] = Array.isArray(parsed.ingredientes)
    ? parsed.ingredientes
        .map((it: Record<string, unknown>): IngRecetaAI => ({
          nombre: String(it.nombre || '').trim(),
          cantidad: Number(it.cantidad) || 0,
          unidad: String(it.unidad || 'g').trim(),
        }))
        .filter((it: IngRecetaAI) => it.nombre)
    : [];

  return {
    nombre: String(parsed.nombre || '').trim() || 'Receta',
    categoria: String(parsed.categoria || '').trim(),
    rinde_cantidad: Math.max(1, Math.round(Number(parsed.rinde_cantidad) || 1)),
    rinde_unidad: String(parsed.rinde_unidad || 'unidades').trim(),
    ingredientes,
    confianza: (parsed.confianza as RecetaExtraida['confianza']) || 'media',
  };
}
