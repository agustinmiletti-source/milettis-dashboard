import { NextRequest, NextResponse } from 'next/server';
import { ACTIVE_NEGOCIO_COOKIE, requireAuth } from '@/lib/auth';

const ACTIVE_NEGOCIO_COOKIE_MAX_AGE = 60 * 60 * 24 * 90;

export async function POST(req: NextRequest) {
  try {
    const { memberships } = await requireAuth();
    const body = await req.json();
    const negocioId = Number(body?.negocio_id);

    if (!Number.isInteger(negocioId) || negocioId <= 0) {
      return NextResponse.json({ error: 'negocio_id invalido' }, { status: 400 });
    }

    const membership = memberships.find(m => m.negocio_id === negocioId && m.status === 'active');
    if (!membership) {
      return NextResponse.json({ error: 'No access to negocio' }, { status: 403 });
    }

    const response = NextResponse.json({
      negocio: {
        id: membership.negocio_id,
        nombre: membership.negocio?.nombre || 'Mi Negocio',
      },
      role: membership.role,
    });

    response.cookies.set(ACTIVE_NEGOCIO_COOKIE, String(membership.negocio_id), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: ACTIVE_NEGOCIO_COOKIE_MAX_AGE,
    });

    return response;
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}
