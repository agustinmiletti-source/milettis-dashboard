import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase-server';
import { createSupabaseAdmin } from '@/lib/supabase-admin';

type TelegramPhotoSize = {
  file_id: string;
  file_unique_id?: string;
  width?: number;
  height?: number;
  file_size?: number;
};

type TelegramDocument = {
  file_id?: string;
  file_unique_id?: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
};

type TelegramMessage = {
  message_id?: number;
  text?: string;
  photo?: TelegramPhotoSize[];
  document?: TelegramDocument;
  chat?: { id?: number | string };
  from?: { id?: number | string; first_name?: string; username?: string };
};

type TelegramUpdate = {
  message?: TelegramMessage;
};

type ActiveBotConnection = {
  id: number;
  negocio_id: number;
  user_id: string;
};

type TelegramFileResponse = {
  ok: boolean;
  result?: {
    file_id: string;
    file_unique_id?: string;
    file_size?: number;
    file_path?: string;
  };
  description?: string;
};

const ACCEPTED_DOCUMENT_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const STORAGE_BUCKET = 'comprobantes';

function detectCommand(text?: string) {
  return text?.trim().match(/^\/([A-Za-z0-9_]+)/)?.[1]?.toLowerCase() || null;
}

function extractStartCode(text?: string) {
  if (!text) return null;

  const match = text.trim().match(/^\/start(?:@\w+)?\s+([A-Za-z0-9_-]+)$/i);
  return match?.[1]?.trim() || null;
}

function getTelegramToken() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN is not configured');
  return token;
}

function getLargestPhoto(photos?: TelegramPhotoSize[]) {
  if (!photos || photos.length === 0) return null;

  return [...photos].sort((a, b) => {
    const aScore = a.file_size || (a.width || 0) * (a.height || 0);
    const bScore = b.file_size || (b.width || 0) * (b.height || 0);
    return bScore - aScore;
  })[0];
}

function getExtensionFromMimeType(mimeType: string) {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return 'jpg';
}

function getYearMonth() {
  const now = new Date();
  const argentinaTime = new Date(now.toLocaleString('en-US', { timeZone: 'America/Argentina/Buenos_Aires' }));
  return `${argentinaTime.getFullYear()}-${String(argentinaTime.getMonth() + 1).padStart(2, '0')}`;
}

function getFileHash(bytes: Buffer) {
  return createHash('sha256').update(bytes).digest('hex');
}

async function sendTelegramMessage(chatId: string, text: string) {
  let token: string;

  try {
    token = getTelegramToken();
  } catch {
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

async function getTelegramFileUrl(fileId: string) {
  const token = getTelegramToken();
  const response = await fetch(`https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`);

  if (!response.ok) {
    throw new Error(`Telegram getFile failed with status ${response.status}`);
  }

  const payload = await response.json() as TelegramFileResponse;
  if (!payload.ok || !payload.result?.file_path) {
    throw new Error(payload.description || 'Telegram getFile did not return file_path');
  }

  return `https://api.telegram.org/file/bot${token}/${payload.result.file_path}`;
}

async function downloadTelegramFile(fileUrl: string) {
  const response = await fetch(fileUrl);

  if (!response.ok) {
    throw new Error(`Telegram file download failed with status ${response.status}`);
  }

  const contentType = response.headers.get('content-type') || 'image/jpeg';
  const arrayBuffer = await response.arrayBuffer();

  return {
    bytes: Buffer.from(arrayBuffer),
    contentType,
  };
}

function getTelegramImageFile(message: TelegramMessage) {
  const largestPhoto = getLargestPhoto(message.photo);
  if (largestPhoto) {
    return {
      fileId: largestPhoto.file_id,
      mimeType: 'image/jpeg',
      sourceType: 'photo' as const,
    };
  }

  const document = message.document;
  if (!document?.file_id) return null;

  if (!document.mime_type || !ACCEPTED_DOCUMENT_MIME_TYPES.includes(document.mime_type)) {
    return {
      fileId: document.file_id,
      mimeType: document.mime_type || 'application/octet-stream',
      sourceType: 'unsupported_document' as const,
    };
  }

  return {
    fileId: document.file_id,
    mimeType: document.mime_type,
    sourceType: 'document' as const,
  };
}

async function getActiveBotConnection(chatId: string): Promise<ActiveBotConnection | null> {
  const supabaseAdmin = createSupabaseAdmin();
  const { data, error } = await supabaseAdmin
    .from('bot_connections')
    .select('id, negocio_id, user_id')
    .eq('provider', 'telegram')
    .eq('provider_chat_id', chatId)
    .eq('status', 'active')
    .order('verified_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data ? {
    id: Number(data.id),
    negocio_id: Number(data.negocio_id),
    user_id: data.user_id,
  } : null;
}

async function uploadComprobanteToStorage(
  bytes: Buffer,
  contentType: string,
  connection: ActiveBotConnection,
  messageId: number | undefined,
  extension: string
) {
  const supabaseAdmin = createSupabaseAdmin();
  const yearMonth = getYearMonth();
  const storagePath = `comprobantes/${connection.negocio_id}/${yearMonth}/${Date.now()}-${messageId || 'telegram'}.${extension}`;
  const { error } = await supabaseAdmin
    .storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, bytes, {
      contentType,
      upsert: false,
    });

  if (error) {
    throw error;
  }

  return storagePath;
}

async function createComprobanteFromTelegram(params: {
  connection: ActiveBotConnection;
  providerMessageId: string | null;
  storagePath: string | null;
  fileHash: string;
  estado: 'uploaded' | 'duplicate';
}) {
  const supabaseAdmin = createSupabaseAdmin();
  const { data, error } = await supabaseAdmin
    .from('comprobantes')
    .insert({
      negocio_id: params.connection.negocio_id,
      user_id: params.connection.user_id,
      bot_connection_id: params.connection.id,
      provider: 'telegram',
      provider_message_id: params.providerMessageId,
      storage_path: params.storagePath,
      file_hash: params.fileHash,
      estado: params.estado,
      tipo: 'desconocido',
    })
    .select('id')
    .single();

  if (error) {
    throw error;
  }

  return data;
}

async function handleTelegramImage(chatId: string, message: TelegramMessage) {
  const imageFile = getTelegramImageFile(message);

  if (!imageFile) {
    return false;
  }

  if (imageFile.sourceType === 'unsupported_document') {
    await sendTelegramMessage(chatId, 'Por ahora solo acepto imagenes de tickets o facturas.');
    return true;
  }

  const connection = await getActiveBotConnection(chatId);
  if (!connection) {
    await sendTelegramMessage(chatId, 'Todavia no tenes Telegram conectado con OpsBite. Genera un codigo desde la app y envia /start CODIGO.');
    return true;
  }

  const telegramFileUrl = await getTelegramFileUrl(imageFile.fileId);
  const downloaded = await downloadTelegramFile(telegramFileUrl);
  const contentType = downloaded.contentType || imageFile.mimeType;
  const extension = getExtensionFromMimeType(contentType);
  const fileHash = getFileHash(downloaded.bytes);
  const providerMessageId = message.message_id ? String(message.message_id) : null;
  const supabaseAdmin = createSupabaseAdmin();

  const { data: duplicate, error: duplicateError } = await supabaseAdmin
    .from('comprobantes')
    .select('id')
    .eq('negocio_id', connection.negocio_id)
    .eq('file_hash', fileHash)
    .limit(1)
    .maybeSingle();

  if (duplicateError) {
    throw duplicateError;
  }

  if (duplicate) {
    await createComprobanteFromTelegram({
      connection,
      providerMessageId,
      storagePath: null,
      fileHash,
      estado: 'duplicate',
    });
    await sendTelegramMessage(chatId, 'Este comprobante parece estar repetido. Lo marque como duplicado en OpsBite.');
    return true;
  }

  const storagePath = await uploadComprobanteToStorage(
    downloaded.bytes,
    contentType,
    connection,
    message.message_id,
    extension
  );

  await createComprobanteFromTelegram({
    connection,
    providerMessageId,
    storagePath,
    fileHash,
    estado: 'uploaded',
  });

  await sendTelegramMessage(chatId, 'Recibi el comprobante y lo guarde en OpsBite. En la proxima fase lo vamos a leer automaticamente.');
  return true;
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
      hasPhoto: Boolean(message?.photo?.length),
      hasDocument: Boolean(message?.document),
    });

    if (!chatId || !message) {
      console.info('Telegram webhook final status:', { status: 200, reason: 'missing_chat_id_or_message' });
      return NextResponse.json({ ok: true, ignored: true, reason: 'missing_chat_id_or_message' });
    }

    const imageHandled = await handleTelegramImage(chatId, message);
    if (imageHandled) {
      console.info('Telegram webhook final status:', { status: 200, reason: 'image_handled' });
      return NextResponse.json({ ok: true, handled: true, reason: 'image_handled' });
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
