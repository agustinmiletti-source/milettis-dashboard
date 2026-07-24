# Avisos de reposición: la cocina (KDS) marca lo que falta

La cocina, desde el KDS, marca un ingrediente como **"Se está por acabar (~30%)"** o
**"Se acabó"**. Ese aviso aparece al instante en **Lista de compras** de OPS, en la sección
**"Pedidos de la cocina"**. Cuando lo marcás **Comprado**, desaparece para todos (también en la cocina).

## Cómo funciona (puente entre las dos apps)
- Tabla compartida `reposicion_avisos` en el mismo Supabase (migración `028`).
- **KDS** (rol `kitchen`): pantalla "Reponer" → lista de ingredientes → botones 🟡 Poco / 🔴 Agotado.
  Inserta/actualiza el aviso. Sin duplicados: si ya está marcado, cambia el nivel.
- **OPS** (usuario logueado): `/compras` lee los pendientes (`/api/reposicion`) y los muestra
  arriba, ordenados (agotado primero), agrupables por proveedor. "Comprado" resuelve el aviso.
- Seguridad: RLS por `kds_role()='kitchen'` (cocina) y `auth.uid()` (OPS). No expone precios al KDS.

## Requisitos
- Migración **`028_reposicion_avisos.sql`** aplicada en Supabase (usa `public.kds_role()`,
  que ya existe por el schema del KDS).

## Notas
- El aviso viaja por **nombre** (y proveedor si el KDS lo tiene), no por ID interno: robusto y
  desacoplado de las tablas de cada app.
- La lista de compras combina estos avisos con lo que detecta por stock bajo (sección aparte).
