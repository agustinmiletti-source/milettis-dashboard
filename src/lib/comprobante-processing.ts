import { z } from 'zod';
import type { NegocioRole } from './permissions';
import { createSupabaseAdmin } from './supabase-admin';

type SupabaseLikeClient = {
  from: (table: string) => any;
};

type ProcessComprobanteOptions = {
  supabase: SupabaseLikeClient;
  comprobanteId: number;
  userId: string;
  memberships: Array<{
    negocio_id: number;
    role: NegocioRole;
    status: string;
  }>;
};

const WRITER_ROLES: NegocioRole[] = ['owner', 'staff', 'consultant', 'admin'];
const STORAGE_BUCKET = 'comprobantes';

const comprobanteItemSchema = z.object({
  descripcion: z.string().nullable().optional(),
  cantidad: z.number().nullable().optional(),
  unidad: z.string().nullable().optional(),
  precio_unitario: z.number().nullable().optional(),
  total: z.number().nullable().optional(),
  categoria_sugerida: z.enum(['mercaderia', 'gasto_general', 'inventario', 'desconocido']).nullable().optional(),
  confidence: z.number().min(0).max(1).nullable().optional(),
});

const comprobanteExtractionSchema = z.object({
  tipo: z.enum(['ticket', 'factura', 'remito', 'desconocido']).default('desconocido'),
  proveedor_nombre: z.string().nullable().optional(),
  proveedor_cuit: z.string().nullable().optional(),
  fecha_emision: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  numero_comprobante: z.string().nullable().optional(),
  moneda: z.string().nullable().optional().default('ARS'),
  subtotal: z.number().nullable().optional(),
  impuestos: z.number().nullable().optional(),
  total: z.number().nullable().optional(),
  categoria_sugerida: z.enum(['mercaderia', 'gasto_general', 'inventario', 'desconocido']).default('desconocido'),
  confianza_ocr: z.number().min(0).max(1).nullable().optional(),
  confianza_clasificacion: z.number().min(0).max(1).nullable().optional(),
  items: z.array(comprobanteItemSchema).default([]),
  warnings: z.array(z.string()).default([]),
});

type ComprobanteExtraction = z.infer<typeof comprobanteExtractionSchema>;

type ComprobanteRow = {
  id: number;
  negocio_id: number;
  estado: string;
  storage_path: string | null;
};

function getOpenAiConfig() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY is not configured');

  return {
    apiKey,
    model: process.env.OPENAI_VISION_MODEL || 'gpt-4o-mini',
  };
}

function getProcessingStatus(extraction: ComprobanteExtraction) {
  const hasTotal = typeof extraction.total === 'number' && Number.isFinite(extraction.total) && extraction.total > 0;
  const hasProvider = Boolean(extraction.proveedor_nombre?.trim());
  const hasCategory = extraction.categoria_sugerida && extraction.categoria_sugerida !== 'desconocido';

  if (!hasTotal) return 'needs_review';
  return hasProvider || hasCategory ? 'ready_to_confirm' : 'needs_review';
}

function normalizeNullableNumber(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function normalizeNullableString(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function buildVisionPrompt() {
  return [
    'Analiza este comprobante gastronomico y devuelve SOLO JSON valido.',
    'No inventes datos. Si un dato no se ve con claridad, usa null.',
    'Los importes deben ser numeros sin simbolos ni separadores de miles.',
    'La fecha debe estar en formato YYYY-MM-DD o null.',
    'categoria_sugerida debe ser una de: mercaderia, gasto_general, inventario, desconocido.',
    'tipo debe ser uno de: ticket, factura, remito, desconocido.',
    'confianza_ocr y confianza_clasificacion deben estar entre 0 y 1.',
    'Inclui items solo si se leen con suficiente claridad.',
    'Estructura exacta:',
    JSON.stringify({
      tipo: 'ticket',
      proveedor_nombre: 'Proveedor',
      proveedor_cuit: '00-00000000-0',
      fecha_emision: '2026-05-07',
      numero_comprobante: 'A-0001-00000001',
      moneda: 'ARS',
      subtotal: 1000,
      impuestos: 210,
      total: 1210,
      categoria_sugerida: 'mercaderia',
      confianza_ocr: 0.9,
      confianza_clasificacion: 0.85,
      items: [
        {
          descripcion: 'Producto',
          cantidad: 1,
          unidad: 'unidad',
          precio_unitario: 1000,
          total: 1000,
          categoria_sugerida: 'mercaderia',
          confidence: 0.8,
        },
      ],
      warnings: ['texto borroso en una esquina'],
    }),
  ].join('\n');
}

async function createSignedImageUrl(storagePath: string) {
  const supabaseAdmin = createSupabaseAdmin();
  const { data, error } = await supabaseAdmin
    .storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(storagePath, 300);

  if (error || !data?.signedUrl) {
    throw new Error(`Could not create signed comprobante URL: ${error?.message || 'missing signed URL'}`);
  }

  return data.signedUrl;
}

async function extractWithOpenAiVision(imageUrl: string): Promise<ComprobanteExtraction> {
  const { apiKey, model } = getOpenAiConfig();

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: buildVisionPrompt() },
            { type: 'image_url', image_url: { url: imageUrl } },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI Vision request failed with status ${response.status}`);
  }

  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;

  if (!content || typeof content !== 'string') {
    throw new Error('OpenAI Vision returned an empty response');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error('OpenAI Vision returned invalid JSON');
  }

  return comprobanteExtractionSchema.parse(parsed);
}

async function markComprobanteFailed(
  supabase: SupabaseLikeClient,
  comprobanteId: number,
  message: string
) {
  await supabase
    .from('comprobantes')
    .update({
      estado: 'failed',
      error_message: message.slice(0, 500),
      updated_at: new Date().toISOString(),
    })
    .eq('id', comprobanteId);
}

export async function processComprobanteWithVision({
  supabase,
  comprobanteId,
  userId,
  memberships,
}: ProcessComprobanteOptions) {
  const { data, error } = await supabase
    .from('comprobantes')
    .select('id, negocio_id, estado, storage_path')
    .eq('id', comprobanteId)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not load comprobante: ${error.message}`);
  }

  const comprobante = data as ComprobanteRow | null;
  if (!comprobante) {
    return { status: 404, body: { error: 'Comprobante no encontrado' } };
  }

  const negocioId = Number(comprobante.negocio_id);
  const membership = memberships.find(m => m.negocio_id === negocioId && m.status === 'active');

  if (!membership) {
    return { status: 403, body: { error: 'No tenes acceso a este comprobante' } };
  }

  if (!WRITER_ROLES.includes(membership.role)) {
    return { status: 403, body: { error: 'Tu rol no permite procesar comprobantes' } };
  }

  if (comprobante.estado !== 'uploaded') {
    return {
      status: 400,
      body: { error: 'Solo se pueden procesar comprobantes en estado uploaded' },
    };
  }

  if (!comprobante.storage_path) {
    await markComprobanteFailed(supabase, comprobanteId, 'El comprobante no tiene archivo asociado');
    return { status: 400, body: { error: 'El comprobante no tiene archivo asociado' } };
  }

  await supabase
    .from('comprobantes')
    .update({
      estado: 'processing',
      error_message: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', comprobanteId);

  try {
    console.info('Processing comprobante with OpenAI Vision', {
      comprobanteId,
      negocioId,
      userId,
    });

    const signedUrl = await createSignedImageUrl(comprobante.storage_path);
    const extraction = await extractWithOpenAiVision(signedUrl);
    const estado = getProcessingStatus(extraction);
    const now = new Date().toISOString();

    const { error: updateError } = await supabase
      .from('comprobantes')
      .update({
        tipo: extraction.tipo,
        proveedor_nombre: normalizeNullableString(extraction.proveedor_nombre),
        proveedor_cuit: normalizeNullableString(extraction.proveedor_cuit),
        fecha_emision: extraction.fecha_emision || null,
        numero_comprobante: normalizeNullableString(extraction.numero_comprobante),
        moneda: normalizeNullableString(extraction.moneda) || 'ARS',
        subtotal: normalizeNullableNumber(extraction.subtotal),
        impuestos: normalizeNullableNumber(extraction.impuestos),
        total: normalizeNullableNumber(extraction.total),
        categoria_sugerida: extraction.categoria_sugerida,
        confianza_ocr: normalizeNullableNumber(extraction.confianza_ocr),
        confianza_clasificacion: normalizeNullableNumber(extraction.confianza_clasificacion),
        raw_openai_response: extraction,
        error_message: extraction.warnings.length > 0 ? extraction.warnings.join(' | ').slice(0, 500) : null,
        estado,
        updated_at: now,
      })
      .eq('id', comprobanteId)
      .eq('negocio_id', negocioId);

    if (updateError) {
      throw new Error(`Could not update comprobante extraction: ${updateError.message}`);
    }

    const { error: deleteItemsError } = await supabase
      .from('comprobante_items')
      .delete()
      .eq('comprobante_id', comprobanteId)
      .eq('negocio_id', negocioId);

    if (deleteItemsError) {
      throw new Error(`Could not clear previous comprobante items: ${deleteItemsError.message}`);
    }

    const items = extraction.items
      .filter(item => normalizeNullableString(item.descripcion) || normalizeNullableNumber(item.total) !== null)
      .map(item => ({
        comprobante_id: comprobanteId,
        negocio_id: negocioId,
        descripcion: normalizeNullableString(item.descripcion),
        cantidad: normalizeNullableNumber(item.cantidad),
        unidad: normalizeNullableString(item.unidad),
        precio_unitario: normalizeNullableNumber(item.precio_unitario),
        total: normalizeNullableNumber(item.total),
        categoria_sugerida: item.categoria_sugerida || 'desconocido',
        confidence: normalizeNullableNumber(item.confidence),
        updated_at: now,
      }));

    if (items.length > 0) {
      const { error: insertItemsError } = await supabase
        .from('comprobante_items')
        .insert(items);

      if (insertItemsError) {
        throw new Error(`Could not insert comprobante items: ${insertItemsError.message}`);
      }
    }

    console.info('Comprobante processed with OpenAI Vision', {
      comprobanteId,
      negocioId,
      estado,
      items: items.length,
    });

    return {
      status: 200,
      body: {
        ok: true,
        comprobante_id: comprobanteId,
        estado,
        total: normalizeNullableNumber(extraction.total),
        items: items.length,
      },
    };
  } catch (processError) {
    const message = processError instanceof Error ? processError.message : 'No se pudo procesar el comprobante';
    console.error('Comprobante Vision processing failed', {
      comprobanteId,
      negocioId,
      message,
    });

    await markComprobanteFailed(supabase, comprobanteId, message);
    return { status: 500, body: { error: 'No se pudo procesar el comprobante' } };
  }
}
