import { NextRequest, NextResponse } from 'next/server';
import { processComprobanteWithVision } from '@/lib/comprobante-processing';
import { requireAuth } from '@/lib/auth';

function getComprobanteIdFromUrl(request: NextRequest) {
  const segments = new URL(request.url).pathname.split('/').filter(Boolean);
  const processIndex = segments.lastIndexOf('process');
  const rawId = processIndex > 0 ? segments[processIndex - 1] : null;
  const comprobanteId = Number(rawId);

  if (!Number.isInteger(comprobanteId) || comprobanteId <= 0) return null;
  return comprobanteId;
}

export async function POST(request: NextRequest) {
  try {
    const comprobanteId = getComprobanteIdFromUrl(request);
    if (!comprobanteId) {
      return NextResponse.json({ error: 'ID de comprobante invalido' }, { status: 400 });
    }

    const { supabase, userId, memberships } = await requireAuth();
    const result = await processComprobanteWithVision({
      supabase,
      comprobanteId,
      userId,
      memberships,
    });

    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected comprobante processing error';
    console.error('POST /api/comprobantes/[id]/process failed:', message);

    if (message === 'Not authenticated') {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    return NextResponse.json({ error: 'No se pudo procesar el comprobante' }, { status: 500 });
  }
}
