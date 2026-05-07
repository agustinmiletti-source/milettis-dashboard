import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

export async function GET() {
  try {
    const { supabase, negocioId } = await requireAuth();

    const { data, error } = await supabase
      .from('bot_connections')
      .select('provider_chat_id, verified_at, last_message_at, status')
      .eq('provider', 'telegram')
      .eq('negocio_id', negocioId)
      .eq('status', 'active')
      .order('verified_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw error;
    }

    return NextResponse.json({
      connected: Boolean(data),
      provider_chat_id: data?.provider_chat_id || null,
      verified_at: data?.verified_at || null,
      last_message_at: data?.last_message_at || null,
      status: data?.status || null,
    });
  } catch (error) {
    console.error('GET /api/bot/telegram/status error:', error);
    return NextResponse.json({ error: 'No se pudo obtener el estado de Telegram' }, { status: 500 });
  }
}
