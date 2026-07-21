import crypto from 'crypto';

// Verifica la firma X-Hub-Signature-256 de Meta con el App Secret.
export function verifySignature(raw: string, header: string | null, appSecret: string): boolean {
  if (!header || !appSecret) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', appSecret).update(raw).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(header));
  } catch {
    return false;
  }
}

// Monto en formato argentino: '.' miles, ',' decimales. "$3.000" -> 3000
export function parseMonto(raw: string): number {
  let t = raw.replace(/[^0-9.,]/g, '');
  if (!t) return 0;
  t = t.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(t);
  return isNaN(n) ? 0 : Math.round(n);
}

// Interpreta un mensaje libre en { monto, tipo, fecha }. Null si no hay monto.
// Ej: "gasté 3000 en verdulería" / "verdulería 3000" / "$5.000 carnicería"
export function parseGasto(text: string): { monto: number; tipo: string; fecha: string } | null {
  const original = (text || '').trim();
  const tokens = original.match(/\d[\d.,]*/g) || [];
  const montos = tokens.map(parseMonto).filter(n => n > 0);
  if (!montos.length) return null;
  const monto = Math.max(...montos);

  let tipo = '';
  const m = original.match(/\b(?:en|de|para|por)\s+(.+)$/i);
  tipo = m ? m[1] : original;
  tipo = tipo
    .replace(/\$?\d[\d.,]*/g, ' ')
    .replace(/\b(gast[eé]|pagu[eé]|compr[eé]|abon[eé]|pesos?|plata|\$)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!tipo) tipo = 'Varios';
  tipo = tipo.charAt(0).toUpperCase() + tipo.slice(1);

  const fecha = new Date().toISOString().slice(0, 10);
  return { monto, tipo, fecha };
}

// Whitelist de números autorizados (WHATSAPP_ALLOWED_NUMBERS, separados por coma).
// Si no está configurada, no filtra (recomendado configurarla).
export function isAllowed(from: string): boolean {
  const list = (process.env.WHATSAPP_ALLOWED_NUMBERS || '')
    .split(',')
    .map(s => s.replace(/\D/g, ''))
    .filter(Boolean);
  if (!list.length) return true;
  const f = from.replace(/\D/g, '');
  return list.some(n => f.endsWith(n) || n.endsWith(f));
}

// Descarga un adjunto (foto) de WhatsApp por su media id → base64 + tipo.
// Requiere WHATSAPP_TOKEN. Dos pasos: pedir la URL temporal, luego el binario.
export async function getMediaBase64(mediaId: string): Promise<{ base64: string; mediaType: string } | null> {
  const token = process.env.WHATSAPP_TOKEN;
  if (!token || !mediaId) return null;
  try {
    const metaRes = await fetch(`https://graph.facebook.com/v20.0/${mediaId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!metaRes.ok) return null;
    const meta = await metaRes.json();
    if (!meta.url) return null;
    const binRes = await fetch(meta.url, { headers: { Authorization: `Bearer ${token}` } });
    if (!binRes.ok) return null;
    const buf = Buffer.from(await binRes.arrayBuffer());
    return { base64: buf.toString('base64'), mediaType: meta.mime_type || 'image/jpeg' };
  } catch {
    return null;
  }
}

// Responde por la Cloud API de WhatsApp.
export async function sendWhatsAppText(to: string, body: string): Promise<void> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) return;
  try {
    await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body } }),
    });
  } catch {
    /* no bloquear el webhook si el envío falla */
  }
}
