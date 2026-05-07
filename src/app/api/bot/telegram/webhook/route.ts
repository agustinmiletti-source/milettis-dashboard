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

function detectCommand(text?: string) {
  return text?.trim().match(/^\/([A-Za-z0-9_]+)/)?.[1]?.toLowerCase() || null;
}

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
    return;
  }

  console.info('Telegram reply sent:', {
    chatId,
    textLength: text.length,
  });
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
    console.info('Telegram webhook final status:', { status: 401, reason: 'secret_mismatch' });

    return NextResponse.json({ error: 'Invalid webhook secret' }, { status: 401 });
  }

  let update: TelegramUpdate;

  try {
    update = await req.json() as TelegramUpdate;
  } catch (error) {
    console.error('Telegram webhook invalid JSON body:', error);
    console.info('Telegram webhook final status:', { status: 400, reason: 'invalid_json' });

    return NextResponse.json({ error: 'Invalid Telegram update body' }, { status: 400 });
  }

  try {
    const message = update.message;
    const chatId = message?.chat?.id ? String(message.chat.id) : null;
    const providerUserId = message?.from?.id ? String(message.from.id) : null;
    const command = detectCommand(message?.text);
    const code = extractStartCode(message?.text);

    console.info('Telegram update received:', {
      hasMessage: Boolean(message),
      messageId: message?.message_id,
      chatId,
      providerUserId,
      command,
      hasCode: Boolean(code),
      codeLength: code?.length || 0,
    });

    if (!chatId) {
      console.info('Telegram webhook final status:', { status: 200, reason: 'missing_chat_id' });
      return NextResponse.json({ ok: true, ignored: true, reason: 'missing_chat_id' });
    }

    if (!code) {
      await sendTelegramMessage(
        chatId,
        'Para conectar Telegram con OpsBite, genera un codigo desde la app y envia: /start CODIGO'
      );
      console.info('Telegram webhook final status:', { status: 200, reason: 'missing_start_code', command });

      return NextResponse.json({ ok: true, ignored: true, reason: 'missing_start_code' });
    }

    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc('redeem_telegram_link_code', {
      p_verification_code: code,
      p_provider_user_id: providerUserId,
      p_provider_chat_id: chatId,
    });

    console.info('Telegram redeem_telegram_link_code result:', {
      success: !error && Boolean(data?.length),
      hasError: Boolean(error),
      errorCode: error?.code,
      errorMessage: error?.message,
      rows: data?.length || 0,
    });

    if (error || !data || data.length === 0) {
      await sendTelegramMessage(
        chatId,
        'No pude activar la conexion. El codigo puede estar vencido o ser invalido. Genera uno nuevo desde OpsBite.'
      );
      console.info('Telegram webhook final status:', { status: 200, reason: 'invalid_or_expired_code' });

      return NextResponse.json({ ok: true, handled: true, reason: 'invalid_or_expired_code' });
    }

    await sendTelegramMessage(
      chatId,
      'Listo. Telegram quedo conectado con tu negocio de OpsBite. Ya podes enviar comprobantes cuando habilitemos la proxima fase.'
    );

    console.info('Telegram webhook final status:', { status: 200, reason: 'connection_active' });

    return NextResponse.json({
      ok: true,
      connection_id: data[0].connection_id,
      negocio_id: data[0].negocio_id,
    });
  } catch (error) {
    console.error('POST /api/bot/telegram/webhook error:', error);
    console.info('Telegram webhook final status:', { status: 500, reason: 'unexpected_error' });

    return NextResponse.json({ error: 'Telegram webhook failed' }, { status: 500 });
  }
}
