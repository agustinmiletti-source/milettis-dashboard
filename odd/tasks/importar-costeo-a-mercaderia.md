# Importar los costos del costeo viejo a Mercadería de Ops

Pasar los 51 insumos con precio del respaldo `milettis-costos-respaldo.json` a la tabla `insumos` del dashboard, con vista previa antes de aplicar y reporte de qué se actualizó, qué se creó y qué quedó afuera.

## Specs

**S1** — Pedido original, verbatim:

> "necesito ingresar a la pagina vieja del costeo pero otra vez esta caida, para poder sacar los costos de mercaderia y pasarlos a ops"

**S2** — El archivo de entrada es el respaldo JSON de la app de costeo (`schemaVersion: 11`), tal como lo exporta el botón "Exportar JSON" de **Datos y acceso**. 51 insumos, 7 recetas, 3 canales.

**S3** — Mapeo directo, sin inventar campos: `purchasePrice → precio_presentacion`, `purchaseQty → cantidad`, `purchaseUnit → unidad` (`un → u`). `precio_unitario` no se escribe: Ops lo deriva con `getPrecioUnitario` a $/g, $/ml o $/u.

**S4** — La cantidad **no se redondea**: `aplicarMercaderiaItems` hace `Math.round(cantidad)` y convertiría "Acelga 2,5 kg" en 3 kg. El importador escribe el valor exacto.

**S5** — Nada se aplica a ciegas: primero una vista previa (`dryRun`) con una fila por insumo que dice `actualizar`, `crear`, `sin_cambio` u `omitir` con su motivo, y el resumen. Recién después se aplica.

**S6** — Reglas de seguridad: sin precio o sin cantidad → `omitir`; unidad no reconocida → `omitir`; nombre repetido dentro del archivo → `omitir` el segundo (para no pisar dos veces el mismo insumo); insumo existente → se actualizan precio y presentación; insumo inexistente → se crea sin categoría (`categoria_id: null`) y con `notas` que digan de dónde vino.

**S7** — El import no toca stock (`stock_actual`): es un import de precios, no una compra.

**S8** — Todo detrás de `requireAuth` contra el `negocio_id` del usuario; nunca con `service_role`.

## Tasks

| ID | Task | Spec | Route | Commit |
| --- | --- | --- | --- | --- |
| T1 | Mapeador puro + test (`src/lib/costeo-import.ts`) | S3, S4, S6 | inline | `feat(mercaderia): mapear el respaldo del costeo a insumos` |
| T2 | Endpoint `POST /api/mercaderia/importar-costeo` con `dryRun` | S5, S7, S8 | inline | `feat(mercaderia): endpoint del import del costeo` |
| T3 | Botón «Importar del costeo» en Mercadería con vista previa | S5 | inline | `feat(mercaderia): importar del costeo desde la pestaña` |
| T4 | Verificación: `node --test`, `tsc --noEmit`, `next build` | S1-S8 | inline | — |

## Log

**L1** — Pedido original, verbatim:

> "necesito ingresar a la pagina vieja del costeo pero otra vez esta caida, para poder sacar los costos de mercaderia y pasarlos a ops"

**L2** — Diagnóstico del costeo (verificado): la página carga (200 en `/` y `/store.mjs`) pero su Supabase de respaldo (`eveqszjnkxkdgjorhmda`) devuelve `526 Invalid SSL certificate` en `/auth/v1/health` y en todas las tablas. Los datos **no** están ahí: viven en el `localStorage` del navegador (`milettis_demo_data`), atados al origen `http://127.0.0.1:8000`. Se recuperaron con el botón **Exportar JSON**.

**L3** — Archivo real recibido: `/Users/agustin/Downloads/milettis-costos-respaldo (1).json` — 51 insumos (48 `food`, 3 `packaging`), unidades kg 34 / g 7 / un 5 / l 3 / ml 1 / vacía 1, `meta.updatedAt 2026-12-04`, `merchandise` y `purchases` vacíos. Solo 2 insumos conservan la nota "Ejemplo" del arranque: el resto son datos propios.

**L4** — Modelo de Ops confirmado: `insumos(precio_presentacion, cantidad, unidad, categoria_id, notas, stock_actual)`, `precio_unitario` derivado por `getPrecioUnitario` (`src/lib/db.ts:17`), y `UNIDADES = ['g','kg','ml','l','u']` en la UI. `aplicarMercaderiaItems` (`src/lib/mercaderia-apply.ts:25`) redondea la cantidad: por eso el importador no lo reusa.
