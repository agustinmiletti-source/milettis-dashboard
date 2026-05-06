import { randomInt } from 'crypto';
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

const CODE_TTL_MINUTES = 15;

function generateCode() {
  return `OB${randomInt(100000, 1000000)}`;
}

export async function POST() {
  try {
    const { supabase, userId, negocioId, role, memberships, activeNegocio } = await requireAuth();
    const membership = memberships.find(m => m.negocio_id === negocioId && m.status === 'active');

    if (!membership) {
      return NextResponse.json({ error: 'No tenés acceso activo al negocio seleccionado' }, { status: 403 });
    }

    const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000).toISOString();
    let verificationCode = generateCode();

    await supabase
      .from('bot_connections')
      .update({ status: 'disabled', updated_at: new Date().toISOString() })
      .eq('provider', 'telegram')
      .eq('user_id', userId)
      .eq('negocio_id', negocioId)
      .eq('status', 'pending');

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { data, error } = await supabase
        .from('bot_connections')
        .insert({
          provider: 'telegram',
          user_id: userId,
          negocio_id: negocioId,
          role_at_connection: role,
          status: 'pending',
          verification_code: verificationCode,
          expires_at: expiresAt,
        })
        .select('id, verification_code, expires_at')
        .single();

      if (!error && data) {
        return NextResponse.json({
          connection_id: data.id,
          provider: 'telegram',
          verification_code: data.verification_code,
          expires_at: data.expires_at,
          expires_in_minutes: CODE_TTL_MINUTES,
          negocio: {
            id: negocioId,
            nombre: activeNegocio?.nombre || 'Mi Negocio',
          },
          instructions: `En Telegram, mandale al bot: /start ${data.verification_code}`,
        });
      }

      if (!error.message?.toLowerCase().includes('duplicate')) {
        throw error;
      }

      verificationCode = generateCode();
    }

    return NextResponse.json({ error: 'No se pudo generar un código único' }, { status: 500 });
  } catch (error) {
    console.error('POST /api/bot/telegram/link-code error:', error);
    return NextResponse.json({ error: 'No se pudo generar el código de Telegram' }, { status: 500 });
  }
}
