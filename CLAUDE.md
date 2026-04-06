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
    inventario/page.tsx   → Gestión de stock y consumo (4 tabs: resumen/compra/movimientos/consumo)
    mezclas/page.tsx      → Mezclas de harinas
    recetas/page.tsx      → Recetas con calculo de costos
    gastos/page.tsx       → Gastos fijos mensuales
    ingresos/page.tsx     → Ingresos por canal de venta (+ FUDO integration)
    resumen/page.tsx      → Resumen financiero
    api/
      setup/route.ts      → Seed de datos (usa RPC seed_new_user)
      insumos/route.ts    → CRUD insumos
      inventario/
        route.ts          → GET resumen (stock status)
        compra/route.ts   → POST registrar compras
        movimientos/route.ts → GET historial de movimientos
        consumo/route.ts  → GET análisis y proyecciones
        ajuste/route.ts   → PUT ajustes manuales de stock
      mezclas/route.ts    → CRUD mezclas
      recetas/route.ts    → CRUD recetas
      gastos/route.ts     → CRUD gastos
      ingresos/route.ts   → CRUD ingresos
      fudo/
        webhook/route.ts  → Recibe eventos del POS FUDO
        sync/route.ts     → Sincroniza ventas de FUDO a ingresos_mensuales
        items/route.ts    → Obtiene desglose de items vendidos
      dashboard/route.ts  → Datos del dashboard
      finanzas/route.ts   → Datos financieros
      negocio/route.ts    → Info del negocio
  lib/
    auth.ts               → requireAuth() - obtiene supabase + negocioId
    supabase-server.ts    → Cliente Supabase server-side (cookies)
    supabase-browser.ts   → Cliente Supabase browser-side
    pricing.ts            → Logica de precios (getPrecioUnitario)
    inventory-service.ts  → deductStockFromSale() - consume ingredients on sale
    validation.ts         → Zod schemas para validar datos (incluye FUDO e inventario schemas)
  components/
    Sidebar.tsx           → Navegacion lateral
    AppShell.tsx          → Layout condicional (oculta sidebar en login)
    FudoSyncButton.tsx    → Botón para sincronizar ventas de FUDO
    FudoItemsDesglose.tsx → Expandible con desglose de items vendidos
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

## Integración FUDO (POS)

### Overview
OpsBite se integra con FUDO POS mediante webhooks para sincronizar automáticamente datos de ventas.

### Flow
1. Ticket se crea en FUDO POS
2. FUDO envía webhook a `POST /api/fudo/webhook` con datos de la venta
3. OpsBite almacena la venta en tabla `ventas_fudo` con detalles de items
4. Usuario abre página `/ingresos` y ve botón "Sincronizar FUDO"
5. Usuario hace clic en botón → llamada a `POST /api/fudo/sync`
6. Sistema suma montos de `ventas_fudo` del mes y crea/actualiza entrada en `ingresos_mensuales`
7. Items vendidos se muestran en sección expandible "Ventas desde FUDO"

### Base de Datos
- **Tabla:** `ventas_fudo`
  - `id`, `negocio_id`, `fudo_ticket_id` (unique key), `fecha_venta`, `monto_total`
  - `items` (JSON) - lista de {nombre, cantidad, precio_unitario}
  - `sincronizado_a_ingresos` (boolean flag)
  - RLS activo para filtrar por negocio_id
  - Índices: negocio_id, (negocio_id, fudo_ticket_id), fecha_venta, sincronizado

- **Categoría:** Se crea automáticamente "FUDO" como canal de ingresos (emoji: 🔲)

### API Endpoints

**POST /api/fudo/webhook** - Recibe webhook del POS FUDO
- Body: { ticket_id, timestamp, total, items, negocio_id }
- Valida payload, verifica negocio_id existe, previene duplicados
- Retorna: { success: true }

**POST /api/fudo/sync** - Sincroniza ventas a ingresos_mensuales
- Body: { mes: "YYYY-MM", fuerza_resync: boolean? }
- Agrupa ventas_fudo por mes, suma montos, crea/actualiza ingresos_mensuales
- Marca ventas como sincronizadas
- Retorna: { sincronizadas, monto_total, detalles }

**GET /api/fudo/items** - Obtiene desglose de items vendidos
- Query: ?mes=YYYY-MM o ?fecha=YYYY-MM-DD
- Agrupa items, calcula totales por producto
- Retorna: { items: [{nombre, cantidad, precio_total, precio_promedio}], detalles }

### Configuración en FUDO
El usuario debe:
1. Acceder a configuración de FUDO
2. Agregar webhook URL: `https://milettis-dashboard.vercel.app/api/fudo/webhook`
3. Incluir negocio_id en payload del webhook
4. Configurar evento: "Venta completada" o equivalente

### Validación
- Zod schemas en `lib/validation.ts`: `FudoWebhookSchema`, `FudoSyncSchema`
- Verificación de negocio_id existente
- Prevención de duplicados con constraint UNIQUE(negocio_id, fudo_ticket_id)
- Manejo de errores con try/catch y toasts

### Frontend
- Componente `FudoSyncButton`: botón naranja con estado (idle/loading/success/error)
- Componente `FudoItemsDesglose`: expandible con tabla de items, desglose por producto
- Ambos en página `/ingresos` integrados con el flujo existente

## Sistema de Gestión de Inventario

### Overview
Tracking automático de consumo de insumos basado en ventas realizadas. Cuando se crea una venta con recetas, el sistema calcula automáticamente qué ingredientes se consumieron y deduce del stock.

### Base de Datos
- **Tabla modificada:** `insumos`
  - Nuevos campos: `stock_actual`, `stock_minimo`, `punto_reorden`

- **Tabla nueva:** `inventario_movimientos`
  - Auditoría completa: id, negocio_id, insumo_id, tipo, cantidad, stock_anterior, stock_nuevo
  - Tipos: 'compra', 'consumo', 'ajuste', 'devolucion'
  - origen_id para vincular con venta/compra origen
  - created_by para rastrear quién hizo el movimiento

- **Tabla nueva:** `consumo_diario`
  - Agregación desnormalizada para reportes rápidos
  - Campos: negocio_id, insumo_id, fecha, cantidad_consumida, numero_ventas
  - UNIQUE constraint en (negocio_id, insumo_id, fecha)

### Lógica de Consumo en Ventas
Cuando se crea una venta (POST /api/ventas):
1. Por cada item vendido (con receta_id)
2. Obtener receta y sus ingredientes
3. Calcular cantidad_consumida = cantidad_ingrediente × (cantidad_vendida / unidades_rinde)
4. Descontar de insumo.stock_actual
5. Registrar en inventario_movimientos con tipo='consumo'
6. Actualizar consumo_diario para ese insumo+fecha

### API Endpoints

**GET /api/inventario/resumen** - Stock summary
- Retorna: todos insumos con status (crítico/bajo/ok)
- Resumen: total, criticos, bajos, ok

**POST /api/inventario/compra** - Registrar compra
- Body: { insumo_id, cantidad, precio_unitario, proveedor?, notas? }
- Incrementa stock_actual
- Registra movimiento con tipo='compra'

**GET /api/inventario/movimientos** - Historial
- Query params: insumo_id?, tipo?, fecha_inicio?, fecha_fin?, limit=100
- Retorna: array de movimientos con detalles

**GET /api/inventario/consumo** - Análisis y proyecciones
- Query: insumo_id required, dias=30 optional
- Retorna:
  * estadisticas: total_consumido, promedio_diario, total_ventas
  * proyecciones: dias_restantes, proxima_compra_sugerida, fecha_agotamiento
  * consumo_historico: array de consumo diario

**PUT /api/inventario/ajuste** - Ajuste manual de stock
- Query: insumo_id required
- Body: { stock_actual, stock_minimo?, punto_reorden? }
- Para inventarios físicos o ajustes

### Frontend

**Página /app/inventario**
- 4 tabs principales:

1. **Stock** (Resumen)
   - Cards: Total, Críticos, Bajos, OK
   - Tabla: Insumo, Stock Actual, Mínimo, Reorden, Estado
   - Color-coding: 🔴 crítico, 🟡 bajo, 🟢 ok

2. **Registrar Compra**
   - Form: Insumo selector, Cantidad, Precio Unitario, Proveedor, Notas
   - Auto-actualiza stock_actual

3. **Historial de Movimientos**
   - Tabla con filtros
   - Fecha, Insumo, Tipo, Cantidad, Stock Antes→Después, Descripción
   - Colores por tipo: verde=compra, azul=consumo, amarillo=ajuste

4. **Análisis de Consumo**
   - Selector de insumo
   - Statistics cards (Total, Promedio, Días Restantes, Compra Sugerida)
   - LineChart de consumo últimos 30 días
   - Alert con fecha estimada de agotamiento

### Validación
- Zod schemas: `AjusteStockSchema`, `CompraSchema`, `InventarioMovimientoSchema`
- Stock negativo permitido (para flexibilidad operativa) pero mostrar alertas críticas
- RLS filtra por negocio_id en todas las operaciones

### Integración con Ventas
- Función `deductStockFromSale()` en `lib/inventory-service.ts`
- Se llama automáticamente en POST /api/ventas
- Maneja recetas simples y compuestas
- Response incluye `inventarioResumen` con detalles del consumo

## Deploy
- Push a main → Vercel auto-deploy
- URL: https://milettis-dashboard.vercel.app
- Variables de entorno en Vercel: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY

## Próximas iteraciones
- Mapeo inteligente de productos FUDO ↔ recetas OpsBite por nombre similar
- Gráficos de ventas por producto en dashboard
- Predicción de costos basada en ventas reales
- Alertas si ventas caen debajo del promedio
- Exportar datos de FUDO a CSV
- Historial de sincronizaciones
