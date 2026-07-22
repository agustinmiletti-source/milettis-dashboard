# Link para cargar gastos sin login (/cargar)

Sirve para que **otras personas** (empleados, familia) carguen gastos/facturas desde su celular,
**sin cuenta ni contraseña**, y **sin ver nada más** del negocio. Solo pueden AGREGAR gastos.

## Cómo se ve para ellos
1. Les pasás el link (por WhatsApp/mail).
2. Lo abren en el celular y tocan **"Agregar a pantalla de inicio"** → les queda un ícono como una app.
3. Adentro: sacan **foto de la factura** (o escriben), la lee la IA, revisan y confirman. Listo.

## Configuración (una vez)
1. En **Vercel → Settings → Environment Variables** agregá:
   - `GASTO_LINK_TOKEN` = un texto secreto y largo (ej: `milettis-2026-x9f3k2`).
   - `ANTHROPIC_API_KEY` = la key de Anthropic (para leer las fotos; la misma del escáner).
2. **Redeploy.**
3. El link que compartís es:
   ```
   https://milettis-dashboard.vercel.app/cargar?k=EL_MISMO_VALOR_DE_GASTO_LINK_TOKEN
   ```

## Seguridad
- Cualquiera **con el link** puede cargar gastos (por eso el token va en el link).
- No expone ninguna otra información ni pantalla del negocio.
- Cada gasto queda con una nota "Link · <nombre que puso la persona>" para saber quién lo cargó.
- Vos revisás/editás/borrás todo desde **Gastos** en OPS.
- Si el link se filtra, cambiá `GASTO_LINK_TOKEN` en Vercel y volvé a compartir el nuevo link.

## Notas
- La foto se achica en el celular antes de enviarse (más rápido y barato).
- Es la alternativa simple a WhatsApp: no necesita número dedicado ni configuración de Meta.
