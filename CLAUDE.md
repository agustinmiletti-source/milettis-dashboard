# Milettis Dashboard (OpsBite) — sistema de gestión gastronómica

App de gestión para **un solo negocio** (la cafetería Milettis Gluten Free). Originalmente era un SaaS multi-cliente con roles consultor/cliente; se está simplificando a **un único negocio de uso propio**.

## Stack
- Next.js 15 (App Router) + TypeScript
- Supabase (PostgreSQL + Auth + RLS)
- Tailwind CSS 4, lucide-react, sonner (toasts), recharts
- Deploy en Vercel: push a `main` → deploy automático → https://milettis-dashboard.vercel.app
- Repo: https://github.com/agustinmiletti-source/milettis-dashboard

## Variables de entorno
Ver `.env.example`. Obligatorias: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

## Menú actual (un solo menú, sin roles)
Definido en `src/lib/role-navigation.ts` (`appLinks`), renderizado en `src/components/Sidebar.tsx`:

- **Inicio** (`/cliente`) — home operativo, sin montos (para empleados)
- **Ventas** (`/ventas`) — carga de ventas de mostrador
- **Recetas y Costos** (`/recetas`) — HUB con 2 pestañas:
  - *Productos*: recetas con ingredientes → costo/margen calculado en vivo
  - *Mercadería*: insumos y sus precios (`MercaderiaTab.tsx`); cambiar un precio recalcula los costos
- **Stock** (`/inventario`) — inventario/consumo
- **Gastos** (`/gastos`) — gastos y mercadería
- **Mezclas** (`/mezclas`) — mezclas de harinas (gluten free)
- 🔒 **Dashboard** (`/`) y 🔒 **Ingresos** (`/ingresos`) — protegidos por PIN del dueño

## Conceptos clave
- **Productos = Recetas**: misma tabla `recetas`. `precio_venta` es el precio; los costos NO se guardan congelados, se calculan en vivo en `GET /api/recetas` desde el precio actual de los insumos.
- **Insumos / mercadería**: tabla `insumos`. El precio editable es `precio_presentacion` (con `cantidad`+`unidad`); `precio_unitario` se deriva (`lib/db.ts` → `getPrecioUnitario`).
- **Ventas → Ingresos**: cada venta (`ventas`) auto-suma a `ingresos_mensuales`. La pantalla **Ingresos** es para delivery/otros canales que NO pasan por mostrador (evitar doble conteo).
- **PIN del dueño**: `negocios.pin_hash` (migración `023`). Las pantallas con números se envuelven en `components/FinanceGate.tsx`; el PIN se verifica en `/api/negocio/pin`. El desbloqueo dura la sesión del navegador.
- **Auth**: `lib/auth.ts` → `requireAuth()` retorna `{ supabase, negocioId, role, ... }`. RLS filtra todo por `negocio_id`.

## Convenciones
- UI en español argentino. Moneda: pesos ($). Precios enteros en DB.
- Acentos de color: ámbar/naranja (general) y esmeralda (recetas/costos).
- Respuestas API: `{ data }` o `{ error }`. Todos los routes usan `.eq('negocio_id', negocioId)`.

## Migraciones
- Las migraciones reales viven en `SQL_MIGRATIONS/` y se aplican **a mano** en el SQL Editor de Supabase.
- SQL histórico/diagnóstico y guías están archivados en `docs/` y `docs/sql/`.

## Features dadas de baja (código dormido, se puede borrar)
- **Telegram** y **Comprobantes** (tickets/facturas con IA): páginas eliminadas; APIs (`/api/bot/*`, `/api/comprobantes/*`) quedaron dormidas.
- **FUDO (POS)**: integración antigua; el flujo actual usa ventas propias.
- Páginas huérfanas tras la unificación: `/resumen`, `/reportes`, `/agency` (aún enlazadas entre sí; limpiar con cuidado).
- Plumbing multi-negocio (`NegocioSwitcher`, `negocio_members`): pendiente de simplificar.

## Impresión de tickets
La app corre en Vercel (serverless) y **no puede** alcanzar una impresora local por USB/red. La impresión se hace **en el navegador** (`window.print()` con ticket formateado para papel térmico 80mm), hacia la impresora instalada como impresora del sistema. Generador de HTML del ticket: `lib/ticket-generator.ts`. (El stub server-side `/api/tickets/imprimir` no imprime de verdad.)
