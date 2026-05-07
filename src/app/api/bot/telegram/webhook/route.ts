import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase-server';

type TelegramMessage = {
  message_id?: number;
  text?: string;
  chat?: { id?: number | string };
  from?: { id?: number | string; first_name?: string; username?: string };
};

type TelegramUpdate = {
  message?: TelegramMessage;
};

function extractStartCode(text?: string) {
  if (!text) return null;

  const match = text.trim().match(/^\/start(?:@\w+)?\s+([A-Za-z0-9_-]+)$/i);
  return match?.[1]?.trim() || null;
}

async function sendTelegramMessage(chatId: string, text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.warn('TELEGRAM_BOT_TOKEN is not configured; skipping Telegram reply');
    return;
  }

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
    }),
  });

  if (!response.ok) {
    const details = await response.text().catch(() => '');
    console.error('Telegram sendMessage failed:', response.status, details);
  }
}

export async function POST(req: NextRequest) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const receivedSecret = req.headers.get('x-telegram-bot-api-secret-token');
  const hasExpectedSecret = Boolean(expectedSecret);
  const hasReceivedSecret = Boolean(receivedSecret);

  console.info('Telegram webhook secret check:', {
    hasExpectedSecret,
    hasReceivedSecret,
    headerName: 'X-Telegram-Bot-Api-Secret-Token',
  });

  if (expectedSecret && receivedSecret !== expectedSecret) {
    console.warn('Telegram webhook secret mismatch:', {
      hasExpectedSecret,
      hasReceivedSecret,
      receivedLength: receivedSecret?.length || 0,
      expectedLength: expectedSecret.length,
    });

    return NextResponse.json({ error: 'Invalid webhook secret' }, { status: 401 });
  }

  try {
    const update = await req.json() as TelegramUpdate;
    const message = update.message;
    const chatId = message?.chat?.id ? String(message.chat.id) : null;
    const providerUserId = message?.from?.id ? String(message.from.id) : null;
    const code = extractStartCode(message?.text);

    if (!chatId) {
      return NextResponse.json({ ok: true, ignored: true, reason: 'missing_chat_id' });
    }

    if (!code) {
      await sendTelegramMessage(
        chatId,
        'Para conectar Telegram con OpsBite, generá un código desde la app y enviá: /start CODIGO'
      );
      return NextResponse.json({ ok: true, ignored: true, reason: 'missing_start_code' });
    }

    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc('redeem_telegram_link_code', {
      p_verification_code: code,
      p_provider_user_id: providerUserId,
      p_provider_chat_id: chatId,
    });

    if (error || !data || data.length === 0) {
      await sendTelegramMessage(
        chatId,
        'No pude activar la conexión. El código puede estar vencido o ser inválido. Generá uno nuevo desde OpsBite.'
      );
      return NextResponse.json({ ok: false, error: 'invalid_or_expired_code' }, { status: 400 });
    }

    await sendTelegramMessage(
      chatId,
      'Listo. Telegram quedó conectado con tu negocio de OpsBite. Ya podés enviar comprobantes cuando habilitemos la próxima fase.'
    );

    return NextResponse.json({
      ok: true,
      connection_id: data[0].connection_id,
      negocio_id: data[0].negocio_id,
    });
  } catch (error) {
    console.error('POST /api/bot/telegram/webhook error:', error);
    return NextResponse.json({ error: 'Telegram webhook failed' }, { status: 500 });
  }
}
