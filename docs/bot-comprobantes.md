# Bot de comprobantes

Esta fase crea la base de datos para recibir comprobantes desde bots externos. Todavia no implementa Telegram, OpenAI Vision, endpoints de confirmacion, UI ni impacto contable.

## Tablas creadas

`bot_connections`

Guarda la vinculacion entre un proveedor externo, como Telegram, un usuario de Supabase y un negocio de OpsBite. Permite mantener conexiones `pending`, `active` o `disabled`.

`comprobantes`

Guarda cada ticket, factura o remito recibido. Incluye ruta de archivo, hash, datos extraidos, estado de procesamiento, proveedor, importes, clasificacion sugerida y campos de confirmacion o rechazo.

`comprobante_items`

Guarda los items extraidos del comprobante. Cada item conserva `negocio_id` para simplificar RLS y futuras consultas por negocio.

## Estados del comprobante

- `received`: se recibio el mensaje.
- `uploaded`: el archivo fue guardado en Storage.
- `processing`: esta en analisis.
- `needs_review`: necesita revision manual.
- `ready_to_confirm`: esta listo para confirmar.
- `confirmed`: el usuario lo confirmo.
- `applied`: ya impacto en OpsBite.
- `rejected`: el usuario lo rechazo.
- `failed`: fallo el procesamiento.
- `duplicate`: se marco como duplicado.

## RLS

Las tres tablas tienen RLS activo.

- Usuarios con membresia activa pueden leer datos de su negocio.
- `owner`, `staff`, `consultant` y `admin` pueden crear datos de su negocio.
- `owner`, `staff`, `consultant` y `admin` pueden actualizar comprobantes para flujos de confirmacion/rechazo.
- `analyst` queda con solo lectura por las funciones RLS existentes.
- No se permite acceso a negocios donde el usuario no tenga membresia.

## Storage

Bucket sugerido:

```txt
comprobantes
```

Configuracion:

- privado
- no publico

Estructura sugerida:

```txt
comprobantes/{negocio_id}/{yyyy-mm}/{comprobante_id}.jpg
```

La migracion intenta crear el bucket desde SQL. Si Supabase no permite hacerlo desde SQL Editor, crearlo manualmente desde:

```txt
Supabase Dashboard -> Storage -> New bucket -> comprobantes -> Public bucket off
```

## Flujo previsto

1. El usuario conecta Telegram con un codigo temporal.
2. Se crea una fila en `bot_connections`.
3. El bot recibe una imagen.
4. La imagen se guarda en Supabase Storage.
5. Se crea una fila en `comprobantes`.
6. OpenAI Vision extrae datos estructurados.
7. Se crean filas en `comprobante_items`.
8. El usuario confirma o rechaza.
9. En una fase posterior, la confirmacion impacta en gastos o mercaderia.

## Queda despues de Fase A

- Crear flujo de vinculacion Telegram.
- Crear webhook de Telegram.
- Descargar y subir imagenes a Storage.
- Crear endpoints de procesamiento.
- Integrar OpenAI Vision.
- Crear pantalla de revision de comprobantes.
- Confirmar/rechazar desde OpsBite o Telegram.
- Impactar en `gastos_mensuales` sin perder el desglose de Mercaderia.

## Fase B: vinculacion Telegram

Endpoints:

- `POST /api/bot/telegram/link-code`: genera un codigo temporal para el usuario autenticado y su negocio activo.
- `POST /api/bot/telegram/webhook`: recibe `/start CODIGO` desde Telegram y activa la conexion si el codigo esta vigente.

Pantalla simple:

- `/bot/telegram`

Variables de entorno:

- `TELEGRAM_BOT_TOKEN`: token del bot de Telegram, usado para responder mensajes.
- `TELEGRAM_WEBHOOK_SECRET`: opcional. Si se configura, el webhook valida el header `x-telegram-bot-api-secret-token`.
- `SUPABASE_SERVICE_ROLE_KEY`: requerido desde Fase C para que el webhook pueda validar conexiones activas, subir archivos al bucket privado y crear comprobantes. Solo se usa despues de validar una `bot_connection` activa.
- `OPENAI_API_KEY`: requerido desde Fase D para analizar comprobantes con Vision.
- `OPENAI_VISION_MODEL`: opcional. Si no se define, se usa `gpt-4o-mini`.

La activacion del codigo se hace con la funcion SQL `redeem_telegram_link_code`, que valida codigo pendiente, vencimiento y membresia activa antes de activar la conexion.

## Fase C: recepcion de imagenes

El webhook acepta:

- fotos de Telegram, usando la imagen de mayor resolucion disponible.
- documentos con `mime_type` `image/jpeg`, `image/png` o `image/webp`.

Si el chat tiene una `bot_connection` activa, el webhook:

1. Descarga el archivo desde Telegram.
2. Calcula `file_hash` con SHA-256.
3. Busca duplicados por `negocio_id` y `file_hash`.
4. Sube el archivo al bucket privado `comprobantes`.
5. Crea una fila en `comprobantes` con `estado = uploaded` y `tipo = desconocido`.

Si detecta un duplicado, crea una fila con `estado = duplicate` y avisa al usuario.

OpenAI Vision, confirmacion e impacto en gastos quedan para fases posteriores.

## Fase D: analisis con OpenAI Vision

Endpoint:

- `POST /api/comprobantes/[id]/process`

El endpoint requiere usuario autenticado, lee el comprobante con RLS y valida que el usuario tenga membresia activa sobre el negocio del comprobante. Solo `owner`, `staff`, `consultant` y `admin` pueden procesar; `analyst` queda en lectura.

Flujo:

1. Busca un comprobante en `estado = uploaded`.
2. Genera una signed URL temporal del archivo privado en Storage.
3. Envia la imagen a OpenAI Vision pidiendo JSON estricto.
4. Valida la salida con Zod.
5. Actualiza `comprobantes` con proveedor, fecha, total, categoria sugerida, confianza y respuesta estructurada.
6. Reemplaza los items anteriores de ese comprobante en `comprobante_items`.
7. Cambia el estado a `ready_to_confirm` si hay total y proveedor o categoria clara; si falta total, queda en `needs_review`; si falla el procesamiento, queda en `failed`.

Columnas actualizadas en `comprobantes`:

- `tipo`
- `proveedor_nombre`
- `proveedor_cuit`
- `fecha_emision`
- `numero_comprobante`
- `moneda`
- `subtotal`
- `impuestos`
- `total`
- `categoria_sugerida`
- `confianza_ocr`
- `confianza_clasificacion`
- `raw_openai_response`
- `error_message`
- `estado`
- `updated_at`

Esta fase no confirma gastos, no impacta `gastos_mensuales`, no toca inventario y no modifica RLS.
