import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import type { NegocioRole } from '@/lib/permissions';

const WRITER_ROLES: NegocioRole[] = ['owner', 'staff', 'consultant', 'admin'];
const ALLOWED_STATUSES = ['rejected', 'duplicate', 'uploaded'] as const;

function getComprobanteIdFromUrl(request: NextRequest) {
  const segments = new URL(request.url).pathname.split('/').filter(Boolean);
  const actionIndex = segments.lastIndexOf('status');
  const rawId = actionIndex > 0 ? segments[actionIndex - 1] : null;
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

    const body = await request.json();
    const estado = String(body?.estado || '').trim();

    if (!ALLOWED_STATUSES.includes(estado as typeof ALLOWED_STATUSES[number])) {
      return NextResponse.json({ error: 'Estado invalido' }, { status: 400 });
    }

    const { supabase, userId, memberships } = await requireAuth();
    const { data: comprobante, error: comprobanteError } = await supabase
      .from('comprobantes')
      .select('id, negocio_id, estado')
      .eq('id', comprobanteId)
      .maybeSingle();

    if (comprobanteError) {
      throw new Error(comprobanteError.message);
    }

    if (!comprobante) {
      return NextResponse.json({ error: 'Comprobante no encontrado' }, { status: 404 });
    }

    const negocioId = Number(comprobante.negocio_id);
    const membership = memberships.find(m => m.negocio_id === negocioId && m.status === 'active');

    if (!membership) {
      return NextResponse.json({ error: 'No tenes acceso a este comprobante' }, { status: 403 });
    }

    if (!WRITER_ROLES.includes(membership.role)) {
      return NextResponse.json({ error: 'Tu rol no permite cambiar comprobantes' }, { status: 403 });
    }

    const now = new Date().toISOString();
    const updatePayload: Record<string, string | null> = {
      estado,
      updated_at: now,
    };

    if (estado === 'rejected') {
      updatePayload.rejected_by = userId;
      updatePayload.rejected_at = now;
    }

    if (estado === 'uploaded') {
      updatePayload.rejected_by = null;
      updatePayload.rejected_at = null;
      updatePayload.error_message = null;
    }

    const { error: updateError } = await supabase
      .from('comprobantes')
      .update(updatePayload)
      .eq('id', comprobanteId)
      .eq('negocio_id', negocioId);

    if (updateError) {
      throw new Error(updateError.message);
    }

    return NextResponse.json({ ok: true, comprobante_id: comprobanteId, estado });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Comprobante status update failed';
    console.error('POST /api/comprobantes/[id]/status failed:', message);
    return NextResponse.json({ error: 'No se pudo actualizar el comprobante' }, { status: 500 });
  }
}
