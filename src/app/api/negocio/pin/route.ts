import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { hashPin, isValidPinFormat } from '@/lib/pin';

// Lee el hash del PIN del negocio. Tolera que la columna no exista todavía
// (si aún no se aplicó la migración 023) devolviendo has_pin = false.
async function getPinHash(
  supabase: Awaited<ReturnType<typeof requireAuth>>['supabase'],
  negocioId: number,
): Promise<{ ok: true; hash: string | null } | { ok: false; missingColumn: boolean }> {
  const { data, error } = await supabase
    .from('negocios')
    .select('pin_hash')
    .eq('id', negocioId)
    .single();

  if (error) {
    const missingColumn = /pin_hash/.test(error.message) || error.code === '42703';
    return { ok: false, missingColumn };
  }
  return { ok: true, hash: (data as { pin_hash: string | null })?.pin_hash ?? null };
}

// GET: ¿el negocio tiene PIN configurado?
export async function GET() {
  try {
    const { supabase, negocioId } = await requireAuth();
    const res = await getPinHash(supabase, negocioId);
    if (!res.ok) {
      // Sin columna => todavía no hay PIN posible.
      return NextResponse.json({ has_pin: false, needs_migration: res.missingColumn });
    }
    return NextResponse.json({ has_pin: !!res.hash });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

// POST: verificar un PIN ingresado.
export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { pin } = await req.json();
    if (!isValidPinFormat(pin)) {
      return NextResponse.json({ ok: false, error: 'PIN inválido' }, { status: 400 });
    }
    const res = await getPinHash(supabase, negocioId);
    if (!res.ok || !res.hash) {
      return NextResponse.json({ ok: false, error: 'No hay PIN configurado' }, { status: 400 });
    }
    return NextResponse.json({ ok: res.hash === hashPin(pin) });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}

// PUT: configurar o cambiar el PIN. Si ya existe uno, exige el PIN actual.
export async function PUT(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const { pin, currentPin } = await req.json();

    if (!isValidPinFormat(pin)) {
      return NextResponse.json({ error: 'El PIN debe tener entre 4 y 8 dígitos' }, { status: 400 });
    }

    const res = await getPinHash(supabase, negocioId);
    if (!res.ok) {
      return NextResponse.json(
        { error: 'Falta aplicar la migración 023_add_negocio_pin.sql en Supabase' },
        { status: 409 },
      );
    }

    // Si ya hay PIN, hay que demostrar que se conoce el actual para cambiarlo.
    if (res.hash) {
      if (!isValidPinFormat(currentPin) || hashPin(currentPin) !== res.hash) {
        return NextResponse.json({ error: 'El PIN actual no es correcto' }, { status: 403 });
      }
    }

    const { error } = await supabase
      .from('negocios')
      .update({ pin_hash: hashPin(pin) })
      .eq('id', negocioId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
}
