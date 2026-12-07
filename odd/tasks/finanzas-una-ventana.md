# Finanzas: las seis pantallas en una sola ventana

Unificar Dashboard, Administrador de Finanzas, Ingresos, Importar ingresos, Reportes e Importar MP en una única ventana `/finanzas` con cuatro pestañas, sin perder ninguna función y manteniendo el PIN del dueño.

## Specs

**S1** — Pedido original, verbatim:

> "Hay 4 / 5 apartados que podrian simplificarse y convivir dentro de 1 solo, porque sino se juntan muchas ventanas que quizas resulven mismas tareas."

**S2** — Alcance, verbatim:

> "A las que yo me referia son: dashboard - administrador de finanzas - ingresos - importar ingresos - reportes - importar MP"

**S3** — Objetivo, verbatim:

> "la idea es tener un sistema gastronomico sencillo que permita entender el funcionamiento del negocio y no perderse en muchas cosas"

**S4** — Mandato de diseño, verbatim:

> "si consideras que se pueden simplificar tareas o hacer algo mejor de como ya esta hecho hazlo"

**S5** — Requisitos derivados:

- Las seis pantallas se sirven desde **una sola ventana** en `/finanzas`, con cuatro pestañas: **Resumen** (`/`), **Ingresos** (`/ingresos`), **Gastos** (`/finanzas`), **Análisis** (`/reportes`).
- **Importar ingresos** deja de ser pantalla y pasa a ser una acción dentro de la pestaña Ingresos. **Importar MP** ídem dentro de Gastos.
- **Ninguna función se pierde**: todo el contenido de las seis sigue accesible.
- El **PIN del dueño** sigue vigente y cubre la ventana completa: un solo `FinanceGate` en `src/app/finanzas/layout.tsx` reemplaza los cinco layouts que hoy lo repiten.
- Las **URLs viejas siguen funcionando** con redirect a la pestaña que corresponda: `/`, `/ingresos`, `/reportes`, `/importar-ingresos`, `/importar-mp`.
- El **menú** pasa de seis entradas a una: «Finanzas», con `locked: true`.
- No se reescribe la lógica interna de ninguna página: se mueven y se montan.

## Tasks

| ID | Specs | Tarea |
|----|-------|-------|
| T1 | S5 | Mover las seis páginas a `src/components/finanzas/` con `git mv`, renombrando el componente |
| T2 | S5 | Hub `/finanzas` con pestañas por `?tab=resumen|ingresos|gastos|analisis` |
| T3 | S5 | Redirects de `/`, `/ingresos`, `/reportes`, `/importar-ingresos`, `/importar-mp` |
| T4 | S5 | Menú: seis entradas a una sola («Finanzas») |
| T5 | S5 | Verificar: build, PIN presente, ruta de cada pestaña, redirects |

## Log

**L1** — Pedido del humano, verbatim:

> "Hay 4 / 5 apartados que podrian simplificarse y convivir dentro de 1 solo, porque sino se juntan muchas ventanas que quizas resulven mismas tareas. Quiero que analices las ventanas que adjunto en la imagen y trabajes para que quede todo ordenado dentro de 1 sola ventana, si consideras que se pueden simplificar tareas o hacer algo mejor de como ya esta hecho hazlo, la idea es tener un sistema gastronomico sencillo que permita entender el funcionamiento del negocio y no perderse en muchas cosas."

**L2** — La captura adjunta no llegó (path efímero de la miniatura de macOS; no estaba en `~/Documents/Capturas de pantalla/`). El humano precisó por texto las seis pantallas.

**L3** — Diagnóstico medido: «Ingresos vs Gastos» se dibuja en `/` y en `/ingresos`; «Productos más vendidos» y «Ventas por horarios» se dibujan en `/` y en `/reportes`; `/` y `/finanzas` consumen los mismos `/api/finanzas`. `/` usa 8 endpoints y es el más cargado.

**L4** — Las seis páginas son `'use client'` con export default y solo imports `@/`, así que se pueden mover sin tocar su lógica. El PIN vive en el `layout.tsx` de cada ruta, no en la página: consolidar deja **un** gate en vez de cinco.

**L5** — Fuera de alcance por decisión del humano: `/gastos` (la pantalla de carga de gastos) no está en las seis y no se toca. `/calculadora` tampoco, aunque también tiene gate propio. Si se quiere sumar, es trabajo aparte: el humano pidió corroborarlo antes.
