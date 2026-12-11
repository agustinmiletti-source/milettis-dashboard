# Masas base: gramos exactos y costo que se actualiza solo

Una masa base (mezcla) tiene que poder usarse en otra receta indicando gramos, mostrando cuánto rinde la mezcla, y su costo tiene que recalcularse cuando cambia el precio de una materia prima.

## Specs

**S1** — Pedido original, verbatim:

> "al momento de querer agregar una masa base quiero que me permita agregar X cantidad de gramos de esa masa, porque de esa forma puedo calcular de forma exacta otras recetas. Ademas quiero que tambien cuando haya modificacion de precios de materias primas esas masas base de actualicen tambien"

**S2** — Decisión del usuario sobre el peso de la masa, verbatim:

> "Suma automática de los gramos de los ingredientes"

El peso total de una masa base es la suma de los gramos de sus componentes. No se pide un peso declarado.

**S3** — Modelo actual (verificado): una masa base es una fila en `mezclas` + sus `mezcla_componentes` en gramos, y además un **insumo espejo** con `es_mezcla = true` cuyo `precio_presentacion` guarda el **costo por gramo** (`updateMezclaCost`), y `getPrecioUnitario` lo devuelve tal cual. O sea: la aritmética por gramo ya es correcta; lo que falta es que el usuario lo vea y no se equivoque de unidad.

**S4** — En el editor de recetas, un insumo que es masa base se agrega **en gramos**: la unidad queda fija en `g`, y el selector muestra el nombre con el rinde y el costo por gramo (`Masa de pizza · 1.250 g · $4,20/g`). Nunca se permite elegir `kg` para una masa base.

**S5** — Cuando se modifica el precio de un insumo, el costo de **todas las masas base que lo usan** se recalcula y se persiste, sin que el usuario tenga que abrir y guardar cada mezcla. Aplica a: edición de precio en Mercadería, importador del costeo y flujos de compra/factura.

**S6** — Si el recálculo falla, la edición del precio **no** se rompe: se registra el error y el precio queda guardado. El recálculo es derivado, no un requisito de la operación.

**S7** — Los tests cubren el costo de la mezcla y el recálculo con un cliente falso en memoria; no requieren base real.

## Tasks

| ID | Task | Spec | Route | Commit |
| --- | --- | --- | --- | --- |
| T1 | Lib pura `mezclas-costos.ts` (rinde, costo por gramo, recálculo) + tests | S2, S3, S7 | inline | `feat(mezclas): costo por gramo y recálculo en un módulo testeable` |
| T2 | Recalcular mezclas al cambiar precio (Mercadería, importador, compras) | S5, S6 | inline | `feat(mezclas): recalcular al cambiar el precio de un insumo` |
| T3 | `/api/insumos` expone `gramos_totales` de cada masa base | S4 | inline | `feat(insumos): exponer el rinde de las masas base` |
| T4 | Editor de recetas: masa base en gramos, unidad fija y rinde visible | S4 | inline | `feat(recetas): masa base en gramos con rinde a la vista` |
| T5 | Verificación: `node --test`, `tsc`, `next build` | S1-S7 | inline | — |

## Log

**L1** — Pedido original, verbatim:

> "al momento de querer agregar una masa base quiero que me permita agregar X cantidad de gramos de esa masa, porque de esa forma puedo calcular de forma exacta otras recetas. Ademas quiero que tambien cuando haya modificacion de precios de materias primas esas masas base de actualicen tambien"

**L2** — Elección del peso: "Suma automática de los gramos de los ingredientes" (sobre las alternativas "peso final cargado a mano" y "las dos").

**L3** — Evidencia: `updateMezclaCost` (`src/app/api/mezclas/route.ts`) escribe `precio_presentacion = totalCosto / totalGramos` y solo se llama en POST/PUT de mezclas; `getPrecioUnitario` (`src/lib/db.ts:17`) devuelve ese valor tal cual para `es_mezcla`. El editor de recetas (`src/app/recetas/page.tsx:380`) ofrece todos los insumos con un selector de unidad libre (`g/kg/ml/l/u`), lo que permite cargar 250 kg de una masa base por error.
