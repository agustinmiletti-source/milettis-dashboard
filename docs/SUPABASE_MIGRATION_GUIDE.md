# 📋 Guía de Aplicación de Migraciones a Supabase

## ⚠️ ANTES DE EMPEZAR

1. **Backup de la base de datos** (recomendado, aunque es reversible)
2. Ten a mano el usuario y contraseña de Supabase
3. Abre la consola SQL de Supabase

## 🚀 Paso 1: Aplicar Migración 013 (Agregar campo 'canal')

Ve a Supabase → SQL Editor → Copia y pega esto:

```sql
-- Migration 013: Agregar campo 'canal' a tabla ventas
-- Permite diferenciar entre ventas en local vs online/delivery
-- Fecha: 16 de abril de 2026

-- Agregar columna canal con valor por defecto 'local'
ALTER TABLE ventas
ADD COLUMN canal VARCHAR(20) DEFAULT 'local';

-- Agregar constraint para valores válidos
ALTER TABLE ventas
ADD CONSTRAINT ventas_canal_check
CHECK (canal IN ('local', 'online', 'delivery'));

-- Crear índice para queries rápidas por canal
CREATE INDEX idx_ventas_canal
ON ventas(negocio_id, canal, fecha_venta);

-- Crear índice compuesto para filtros frecuentes
CREATE INDEX idx_ventas_canal_metodo_pago
ON ventas(negocio_id, canal, metodo_pago, fecha_venta);

-- Comentarios para documentación
COMMENT ON COLUMN ventas.canal IS 'Canal de venta: local (mostrador), online (delivery/pedidos online), delivery (entregas/reservas)';
```

**Resultado esperado:** ✅ La tabla `ventas` ahora tiene el campo `canal`

---

## 🚀 Paso 2: Aplicar Migración 014 (Agregar categoría "Ventas Online")

Ve a Supabase → SQL Editor → Copia y pega esto:

```sql
-- Migration 014: Agregar categoría 'Ventas Online' a ingresos
-- Para registrar ingresos de ventas online con efectivo
-- Fecha: 15 de abril de 2026

-- Agregar categoría 'Ventas Online' para usuarios existentes
-- que no tengan esta categoría
INSERT INTO ingresos_categorias (nombre, emoji, orden, negocio_id)
SELECT 'Ventas Online', '🛒', 2, negocio_id
FROM negocios
WHERE negocio_id NOT IN (
  SELECT DISTINCT negocio_id
  FROM ingresos_categorias
  WHERE nombre = 'Ventas Online'
)
ON CONFLICT DO NOTHING;

-- Verificar que se creó correctamente
SELECT COUNT(*) as categorias_creadas FROM ingresos_categorias WHERE nombre = 'Ventas Online';
```

**Resultado esperado:** ✅ Deberías ver un número > 0 mostrando cuántas categorías se crearon

---

## ✅ Paso 3: Verificación Post-Migraciones

Ejecuta estas queries para verificar que todo está bien:

### 3.1 Verificar que el campo 'canal' existe

```sql
-- Ver estructura de tabla ventas
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'ventas' AND column_name = 'canal';
```

**Esperado:**
```
column_name | data_type   | column_default
canal       | character varying | 'local'::character varying
```

### 3.2 Verificar los índices

```sql
-- Ver índices creados
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'ventas' AND indexname LIKE 'idx_ventas_canal%';
```

**Esperado:**
```
2 filas con los índices creados
```

### 3.3 Verificar la categoría de ingresos

```sql
-- Ver categoría "Ventas Online"
SELECT id, nombre, emoji, orden FROM ingresos_categorias
WHERE nombre = 'Ventas Online'
ORDER BY negocio_id
LIMIT 5;
```

**Esperado:**
```
Multiple rows con 'Ventas Online' y emoji '🛒'
```

---

## 🧪 Paso 4: Pruebas Funcionales

### 4.1 Probar Venta Online con Efectivo

1. **En la app**, ve a `/ventas-online`
2. **Crea una venta** con:
   - Producto: Cualquiera
   - Cantidad: 1
   - Método de Pago: **💵 Efectivo**
   - Monto entregado: Lo necesario para el cambio
3. **Guarda**

**Verificar en Supabase:**

```sql
-- Ver la venta creada
SELECT id, fecha_venta, canal, metodo_pago, monto_total
FROM ventas
WHERE canal = 'online' AND metodo_pago = 'Efectivo'
ORDER BY created_at DESC
LIMIT 1;
```

**Verificar en /ingresos (en la app):**
- Deberías ver un aumento en "Ventas Online" del monto de la venta

---

### 4.2 Probar Venta Online con Pago Online

1. **En la app**, ve a `/ventas-online`
2. **Crea una venta** con:
   - Producto: Cualquiera
   - Cantidad: 1
   - Método de Pago: **💳 Pago Online**
3. **Guarda**

**Verificar en Supabase:**

```sql
-- Ver la venta creada
SELECT id, fecha_venta, canal, metodo_pago, monto_total
FROM ventas
WHERE canal = 'online' AND metodo_pago = 'Pago Online'
ORDER BY created_at DESC
LIMIT 1;
```

**Verificar en /ingresos (en la app):**
- NO debería haber aumento (pendiente de verificación)

---

### 4.3 Verificar Registros de Ingresos

```sql
-- Ver ingresos registrados por venta online
SELECT ic.nombre as categoria, im.monto, im.mes
FROM ingresos_mensuales im
JOIN ingresos_categorias ic ON im.ingreso_categoria_id = ic.id
WHERE ic.nombre IN ('Ventas en Local', 'Ventas Online')
ORDER BY im.created_at DESC
LIMIT 10;
```

**Esperado:**
- Filas con 'Ventas Online' solo para ventas con Efectivo
- Filas con 'Ventas en Local' para ventas local

---

### 4.4 Verificar Analytics

1. **En la app**, ve a `/analytics`
2. **Selecciona período**: "Este mes"
3. **Verifica que:**
   - Las columnas 🏪 Local y 🛒 Online aparecen
   - Hay datos de productos
   - Los porcentajes suman correctamente

**En Supabase:**

```sql
-- Ver ventas por canal
SELECT canal, COUNT(*) as total, SUM(monto_total) as ingresos
FROM ventas
WHERE negocio_id = (SELECT id FROM negocios LIMIT 1)
  AND fecha_venta >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY canal;
```

**Esperado:**
```
local | X ventas | $Y ingresos
online | X ventas | $Y ingresos
```

---

## 📊 Paso 5: Validación Completa (Checklist)

```
MIGRACIONES
□ Migration 013 aplicada sin errores
□ Migration 014 aplicada sin errores
□ Campo 'canal' existe con default 'local'
□ Constraint 'ventas_canal_check' creado
□ Índices creados correctamente
□ Categoría 'Ventas Online' existe para todos los negocios

FUNCIONALIDAD VENTA LOCAL
□ /ventas funciona igual que antes
□ Crea ventas con canal = 'local'
□ Registra ingresos en "Ventas en Local"
□ Stock se deduce correctamente

FUNCIONALIDAD VENTA ONLINE
□ /ventas-online carga sin errores
□ Solo muestra 2 métodos de pago
□ Efectivo registra ingresos en "Ventas Online"
□ Pago Online no registra ingresos
□ Stock se deduce correctamente

ANALYTICS
□ /analytics carga sin errores
□ Muestra columnas 🏪 Local y 🛒 Online
□ Datos son correctos por canal
□ Porcentajes calculan correctamente
□ Sorting funciona en todas las columnas

INGRESOS
□ Ventas local aparecen en "Ventas en Local"
□ Ventas online Efectivo aparecen en "Ventas Online"
□ Ventas online Pago Online no aparecen
□ Montos coinciden con las ventas
```

---

## 🚨 Si Algo Sale Mal

### Error: "violates unique constraint"
**Solución:** La migración 014 intenta insertar duplicados. Ejecuta esta query primero:
```sql
-- Borrar categoría duplicada si existe
DELETE FROM ingresos_categorias 
WHERE nombre = 'Ventas Online' AND negocio_id IN (
  SELECT negocio_id FROM ingresos_categorias 
  WHERE nombre = 'Ventas Online' 
  GROUP BY negocio_id 
  HAVING COUNT(*) > 1
);
```

### Error: "column already exists"
**Solución:** El campo ya existe. Verifica con:
```sql
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'ventas' AND column_name = 'canal';
```

### Error: "constraint violates"
**Solución:** Hay ventas con valores inválidos en canal. Ejecuta:
```sql
-- Actualizar ventas con canal inválido
UPDATE ventas SET canal = 'local' 
WHERE canal IS NULL OR canal NOT IN ('local', 'online', 'delivery');
```

### La app no muestra datos de Analytics
**Solución:**
1. Limpia caché del navegador (Ctrl+Shift+Delete)
2. Recarga la página (F5)
3. Verifica en consola (F12) si hay errores
4. Asegúrate de que hay ventas en el período seleccionado

---

## 🔄 Paso 6: Deploy a Vercel

Una vez que todo funciona localmente:

```bash
# En tu terminal
cd path/to/milettis-tienda/milettis/dashboard

# Asegúrate de que todo está commiteado
git status
# Debería mostrar "nothing to commit, working tree clean"

# Vercel auto-deploya cuando haces push a main
git push origin main

# Verifica el deploy en Vercel dashboard
# https://vercel.com/deployments
```

**Espera** ~2-3 minutos para que Vercel termine de deployar.

---

## 📞 Rollback (Si es Necesario)

Si algo sale muy mal y necesitas volver atrás:

```sql
-- ROLLBACK Migration 014 (borrar categoría)
DELETE FROM ingresos_mensuales 
WHERE ingreso_categoria_id IN (
  SELECT id FROM ingresos_categorias WHERE nombre = 'Ventas Online'
);

DELETE FROM ingresos_categorias WHERE nombre = 'Ventas Online';

-- ROLLBACK Migration 013 (borrar campo canal)
ALTER TABLE ventas DROP CONSTRAINT ventas_canal_check;
DROP INDEX idx_ventas_canal_metodo_pago;
DROP INDEX idx_ventas_canal;
ALTER TABLE ventas DROP COLUMN canal;
```

---

## ✅ Conclusión

Después de seguir todos estos pasos, deberías tener:

✅ Base de datos con soporte para multi-canal  
✅ Sistema de Ventas Online funcionando  
✅ Registros de ingresos automáticos e inteligentes  
✅ Analytics mostrando datos por canal  
✅ App deployada a Vercel  

**¿Listo para comenzar?** 🚀

