# Importar gastos desde Mercado Pago (Resumen de cuenta)

Menú **Importar MP** (🔒 PIN del dueño). Subís el **Resumen de cuenta** (PDF) de MP y carga
automáticamente las **salidas** (gastos), clasificándolas y aprendiendo tus proveedores.

## Qué archivo bajar de MP
El **"Resumen de cuenta" / "Estado de cuenta"** (PDF), NO el reporte de "Liberaciones/Ventas".
Se reconoce porque cada movimiento tiene una **Descripción** ("Pago con QR …", "Transferencia
enviada …", "Pago de servicio …").

## Cómo funciona
1. Subís el PDF → Claude lee el resumen y extrae **solo las salidas** (ignora ingresos:
   "Liquidación de dinero", "Transferencia recibida", "Rendimientos").
2. Cada salida se clasifica con las **reglas aprendidas** (destinatario → tipo, o "ignorar").
   Los que no tienen regla quedan para clasificar a mano.
3. Revisás la tabla: asignás el **tipo** de gasto, marcás **Ignorar** (personales / transferencias
   a tu banco) y **Recordar** (guarda la regla para la próxima).
4. **Importar** → crea los gastos. No duplica: guarda el **ID de operación** de MP (`external_id`),
   así podés re-subir el mismo mes sin cargar dos veces.

## Requisitos
- `ANTHROPIC_API_KEY` en Vercel (lee el PDF).
- **Migración `027_gastos_mp_import.sql`** aplicada en Supabase (tabla `gasto_reglas` + columna
  `external_id` en `gastos_mensuales`).

## Notas
- Pensado para uso **mensual** (un PDF por mes).
- Las reglas se guardan por negocio (tabla `gasto_reglas`), así el aprendizaje es compartido.
- Costo de IA: leer un resumen de ~30-40 páginas es de centavos de dólar por vez.
