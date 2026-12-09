# Finanzas: preguntar y obtener el número

Una caja de preguntas dentro de `/finanzas`: el usuario escribe en lenguaje natural ("¿cuántas viandas se vendieron?") y recibe el dato calculado por el servidor, sin navegar pestañas ni armar reportes a mano.

## Specs

**S1** — Pedido original, verbatim:

> "Quiero que dentro del modelo de finanzas tengamos una forma de hacer preguntas y que nos devuelva el dato que pedimos, para acelerar la busqueda. Por ejemplo, entro a finanzas y quiero saber cuantas viandas se vendieron, entonces pregunto desde ese apartado y me indica que se vendieron X cantidad de viandas. Se entiende?"

**S2** — Motor elegido por el usuario, verbatim:

> "Híbrido: Claude elige entre métricas ya calculadas"

Es decir: el modelo de lenguaje **solo interpreta la pregunta** y la traduce a una de las métricas del catálogo cerrado. El número lo calcula el servidor con código propio sobre la base. El modelo nunca escribe SQL, nunca ve datos del negocio y nunca produce la cifra final.

**S3** — Alcance elegido por el usuario, verbatim:

> "Todo lo que hoy muestra finanzas"

Cubre: ventas por producto, cantidad de tickets, ticket promedio, facturación por canal, gastos y sus categorías, resultado, margen de contribución, punto de equilibrio y comparación entre dos períodos.

**S4** — El catálogo de métricas es cerrado. Una pregunta fuera del catálogo devuelve un mensaje que explica qué se puede preguntar, nunca un número inventado ni una aproximación silenciosa.

**S5** — Todo número devuelto se apoya en datos reales del negocio activo (`negocio_id` del usuario autenticado). Sin `ANTHROPIC_API_KEY` la respuesta es un error explícito, no un resultado vacío.

**S6** — Las cantidades por producto salen de `ventas.items` (JSONB: `nombre`, `cantidad`, `precio_unitario`, `subtotal`, `receta_id?`). Los gastos se registran por mes (`gastos_mensuales.mes`), así que cualquier métrica que los use informa el mes completo, no un rango parcial.

**S7** — La respuesta declara siempre el período usado y, cuando cuenta productos por nombre, muestra qué productos contó. Si no encontró ninguno, lista los nombres que sí existen en el período.

**S8** — Convenciones del repo: moneda en pesos enteros, `Intl.NumberFormat('es-AR')`, fechas y meses de Argentina (`America/Argentina/Buenos_Aires`), textos de interfaz en español rioplatense.

## Tasks

| ID | Task | Spec | Route | Commit |
| --- | --- | --- | --- | --- |
| T1 | Núcleo determinístico de métricas (`src/lib/finanzas-metricas.ts`) + test ejecutable con `node:test` | S4, S6, S7, S8 | inline | `feat(finanzas): métricas de ventas por producto y período` |
| T2 | Intérprete de la pregunta con Claude + esquema cerrado (`src/lib/finanzas-pregunta.ts`) | S2, S4, S5 | inline | `feat(finanzas): traducir la pregunta a una métrica del catálogo` |
| T3 | Endpoint `POST /api/finanzas/preguntar` con auth y armado de la respuesta | S5, S6, S7 | inline | `feat(finanzas): endpoint de preguntas sobre los números` |
| T4 | Pestaña «Preguntar» en `/finanzas` | S1, S8 | inline | `feat(finanzas): pestaña para preguntar` |
| T5 | Verificación: `node --test`, `tsc --noEmit`, `lint`, `build` | S4-S8 | inline | — |

## Log

**L1** — Pedido original, verbatim:

> "Quiero que dentro del modelo de finanzas tengamos una forma de hacer preguntas y que nos devuelva el dato que pedimos, para acelerar la busqueda. Por ejemplo, entro a finanzas y quiero saber cuantas viandas se vendieron, entonces pregunto desde ese apartado y me indica que se vendieron X cantidad de viandas. Se entiende?"

**L2** — Decisión de motor (respuesta del usuario a la consulta de diseño): «Híbrido: Claude elige entre métricas ya calculadas» — "La pregunta libre la interpreta Claude, pero solo puede elegir entre consultas que ya existen en el código (ventas por producto, totales, gastos). Nunca toca la base directamente: sin SQL generado, respuestas predecibles y auditables."

**L3** — Decisión de alcance: «Todo lo que hoy muestra finanzas» — "Cualquier número visible en la sección: ventas, gastos, resultado, comparación con el período anterior, y desglose por canal (local/online)."

**L4** — Evidencia del repo al arrancar: `ventas.items` es JSONB con `cantidad` por ítem (`SQL_MIGRATIONS/003_add_ventas_table.sql:16`); `ventas_fudo` no se usa en `src/` (los tickets de FUDO entran como ingreso mensual, sin ítems); los gastos son mensuales (`gastos_mensuales`); el repo ya usa Claude vía `ANTHROPIC_API_KEY` en `src/lib/gasto-ai.ts`, `ingreso-ai.ts` y `receta-ai.ts`; no hay runner de tests instalado, pero Node 26 ejecuta TypeScript por *type stripping*, así que el test del núcleo corre con `node --test` sin agregar dependencias.

**L5** — Cortes de review: el branch `feat/finanzas-preguntas` quedó en tres commits — `5e4a9e2` núcleo + test (479 líneas, el corte más grande), `7172095` intérprete, `035842d` endpoint. La pestaña y su cableado van en un cuarto commit. Total ~1.2k líneas autoradas: publicar como cadena de PRs o como PR único queda a decisión del usuario.

**L6** — Lint no verificable en este repo: `next lint` y `eslint` fallan al cargar la config (`@rushstack/eslint-patch` sobre ESLint 9.39.4) incluso en archivos no tocados por esta feature. Es una rotura de tooling previa, no del cambio. Verificación usada: `node --test` (14/14), `tsc --noEmit` (limpio) y `next build`.
