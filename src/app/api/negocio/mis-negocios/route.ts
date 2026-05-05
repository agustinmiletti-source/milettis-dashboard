import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

export async function GET() {
  try {
    const { memberships, negocioId } = await requireAuth();

    const negocios = memberships.map(membership => ({
      negocio_id: membership.negocio_id,
      nombre: membership.negocio?.nombre || 'Mi Negocio',
      role: membership.role,
      status: membership.status,
      active: membership.negocio_id === negocioId,
    }));

    return NextResponse.json({
      active_negocio_id: negocioId,
      negocios,
    });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}
