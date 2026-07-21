# Reportar gastos por WhatsApp (número de OPS)

Cada persona le manda un mensaje al **número de WhatsApp del negocio** (ej: "Verdulería 3000")
y el gasto se carga solo en OPS. Es 1‑a‑1 con la API oficial de Meta (no grupo).

## 1. Crear la app en Meta
1. Entrá a https://developers.facebook.com/ → **My Apps → Create App** → tipo **Business**.
2. Agregá el producto **WhatsApp**.
3. Meta te da un **número de prueba** y un **Phone Number ID** (sirve para arrancar).
   Para producción se agrega un número propio (que NO sea un WhatsApp personal ya usado).

## 2. Datos que tenés que copiar (van a Vercel como variables)
En el panel de WhatsApp / App Settings:
- **Phone Number ID** → `WHATSAPP_PHONE_NUMBER_ID`
- **Access token** (generá uno **permanente**) → `WHATSAPP_TOKEN`
- **App Secret** (App Settings → Basic) → `WHATSAPP_APP_SECRET`
- Un texto secreto que elegís vos → `WHATSAPP_VERIFY_TOKEN`
- Los números autorizados a cargar (con código de país) → `WHATSAPP_ALLOWED_NUMBERS`

Cargalas en **Vercel → Project → Settings → Environment Variables** y redeploy.

## 3. Configurar el webhook en Meta
1. WhatsApp → **Configuration → Webhook → Edit**.
2. **Callback URL:** `https://milettis-dashboard.vercel.app/api/whatsapp/webhook`
3. **Verify token:** el mismo valor que pusiste en `WHATSAPP_VERIFY_TOKEN`.
4. Verificá y **suscribite al campo `messages`**.

## 4. Probar
- Agregá tu número como destinatario de prueba (en modo test) y mandá al número de OPS:
  `gasto verdulería 3000`
- Deberías recibir: `✅ Cargado: $3.000 en "Verdulería" (fecha)...` y verlo en **Gastos**.

## Formatos que entiende
**Texto:**
- **El mensaje tiene que empezar con la palabra `gasto`.** Cualquier otro texto se ignora.
- `gasto verdulería 3000` · `gasto 3000 en carnicería` · `gasto $5.000 luz` · `gasto alquiler 12000`
- Toma el número como monto y el texto (después de "en/de/por") como tipo. Fecha = hoy.

**Foto de factura/ticket (con IA):**
- Un número **autorizado** puede mandar directamente la **foto** del comprobante (sin escribir nada).
- La lee Claude y extrae tipo, monto y fecha, y carga el gasto. Responde con lo que entendió.
- Requiere `ANTHROPIC_API_KEY` en Vercel (la misma del escáner de la app). Si falta, avisa que
  no está configurado. Se puede agregar un texto/caption a la foto para dar contexto.

## Seguridad / cuidados
- **Usá un número DEDICADO** para el bot (no el de atención al cliente): la Cloud API "toma" el
  número y no se puede usar en la app de WhatsApp normal.
- **Palabra clave `gasto`**: solo esos mensajes se procesan → los mensajes comunes no se cargan por error.
- La **firma** (`WHATSAPP_APP_SECRET`) asegura que el POST venga de Meta.
- La **whitelist** (`WHATSAPP_ALLOWED_NUMBERS`) evita que un número ajeno cargue gastos.
- **Configurá firma + whitelist.**

## Cómo sumar más personas
- Cada persona le manda el gasto (texto o foto) al número de OPS desde su propio celular.
- Agregá el número de cada una a `WHATSAPP_ALLOWED_NUMBERS` (separados por coma, con código de país)
  y redeploy. Solo esos números pueden cargar.
- En **modo test** de Meta, además hay que agregar cada número como destinatario de prueba. Para que
  cualquiera pueda escribir sin esa restricción hay que pasar la app a **producción** (verificación de Meta).

## Pendiente / mejoras
- Audios (transcribir con IA) — fase 2.
- Confirmación previa ("¿confirmás?") en vez de cargar directo.
- Anti-duplicados por id de mensaje (si Meta reintenta un webhook lento, podría duplicar).
