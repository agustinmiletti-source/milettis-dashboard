# Escanear ticket con IA (Gastos)

En **Gastos** hay un botón **"Escanear ticket"**. Sacás/subís una foto del comprobante
(o escribís el gasto en texto), la IA lo lee y te muestra los datos para revisar antes de cargar.

Flujo: foto o texto → la IA extrae **tipo, monto, fecha, comercio, detalle** → revisás/corregís → **Guardar gasto**.
Nunca carga solo: siempre confirmás vos.

## Configuración (una sola vez)
1. Entrá a https://console.anthropic.com → **API Keys** → creá una key.
2. En **Vercel → Project → Settings → Environment Variables** agregá:
   - `ANTHROPIC_API_KEY` = la key (empieza con `sk-ant-...`)
   - (opcional) `ANTHROPIC_MODEL` = `claude-opus-4-8` (es el valor por defecto)
3. **Redeploy** para que tome la variable.

Sin `ANTHROPIC_API_KEY`, el botón responde "Falta configurar ANTHROPIC_API_KEY".

## Costo
Se paga por uso a Anthropic (por foto leída). Las imágenes se achican en el navegador
(máx. 1500px, JPEG) antes de enviarse para que salga más barato y rápido.

## Cómo funciona por dentro
- Cliente: `src/components/GastoFotoModal.tsx` (achica la imagen, muestra el formulario de revisión).
- Endpoint: `src/app/api/gastos/foto/route.ts` → llama a Claude (`/v1/messages`) con la imagen y
  un `output_config` JSON schema; **solo devuelve** lo detectado (no crea el gasto).
- Al confirmar, el modal hace `POST /api/gastos` con `categoria_nombre`, `monto`, `fecha`, `notas`
  (el mismo camino que la carga manual).

## Pendiente / mejoras
- Audios (transcribir) — fase 2.
- Cargar varias fotos de una.
