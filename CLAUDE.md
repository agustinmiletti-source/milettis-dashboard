# OpsBite - Sistema de gestion de costos gastronomicos (SaaS)

## Stack
- Next.js 15 (App Router) + TypeScript
- Supabase (PostgreSQL + Auth + RLS)
- Tailwind CSS 4
- Recharts para graficos
- Vercel para deploy
- GitHub: https://github.com/agustinmiletti-source/milettis-dashboard

## Estructura
```
src/
  app/
    page.tsx              → Dashboard principal (KPIs, graficos)
    login/page.tsx        → Login
    register/page.tsx     → Registro + seed automatico
    insumos/page.tsx      → CRUD de ingredientes/insumos
    mezclas/page.tsx      → Mezclas de harinas
    recetas/page.tsx      → Recetas con calculo de costos
    gastos/page.tsx       → Gastos fijos mensuales
    ingresos/page.tsx     → Ingresos por canal de venta
    resumen/page.tsx      → Resumen financiero
    api/
      setup/route.ts      → Seed de datos (usa RPC seed_new_user)
      insumos/route.ts    → CRUD insumos
      mezclas/route.ts    → CRUD mezclas
      recetas/route.ts    → CRUD recetas
      gastos/route.ts     → CRUD gastos
      ingresos/route.ts   → CRUD ingresos
      dashboard/route.ts  → Datos del dashboard
      finanzas/route.ts   → Datos financieros
      negocio/route.ts    → Info del negocio
  lib/
    auth.ts               → requireAuth() - obtiene supabase + negocioId
    supabase-server.ts    → Cliente Supabase server-side (cookies)
    supabase-browser.ts   → Cliente Supabase browser-side
    pricing.ts            → Logica de precios (getPrecioUnitario)
  components/
    Sidebar.tsx           → Navegacion lateral
    AppShell.tsx          → Layout condicional (oculta sidebar en login)
  middleware.ts           → Proteccion de rutas + refresh de sesion
```

## Arquitectura Multi-tenant
- Cada usuario tiene un `negocio` (tabla negocios)
- TODAS las tablas de datos tienen `negocio_id`
- RLS activo en Supabase filtra por negocio_id
- `requireAuth()` retorna { supabase, userId, negocioId }
- Todos los API routes usan .eq('negocio_id', negocioId)

## Logica de precios
- precio_unitario = precio_presentacion / cantidad / (1000 si kg o l)
- costo_ingrediente = cantidad_en_receta × precio_unitario
- costo_total_receta = suma(ingredientes) + envase + otros_costos

## Seed de nuevos usuarios
- Funcion SQL: `seed_new_user(p_user_id, p_negocio_name)`
- Se llama via `supabase.rpc()` desde /api/setup
- Crea: 7 categorias, 42 insumos, 4 recetas, 13 gastos_categorias, 5 ingresos_categorias
- Usa SECURITY DEFINER para bypassear RLS

## Convenciones
- Colores principales: naranja (#F97316), amarillo suave para fondos
- Idioma de la UI: español argentino
- API responses: { data } o { error, details }
- Moneda: pesos argentinos ($)
- Todos los precios son numeros enteros (sin decimales en DB)

## Deploy
- Push a main → Vercel auto-deploy
- URL: https://milettis-dashboard.vercel.app
- Variables de entorno en Vercel: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
