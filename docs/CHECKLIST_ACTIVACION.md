# ✅ CHECKLIST: Activación de Ventas Online

**Versión:** 1.0  
**Fecha:** 16 de Abril de 2026  
**Estado:** Listo para implementar  

---

## FASE 1: PREPARACIÓN (15 min)

### 1.1 Verifica que el código está en GitHub

```bash
cd path/to/milettis-tienda/milettis/dashboard
git status
# Debería mostrar: "On branch main, nothing to commit, working tree clean"
```

**Resultado esperado:**
- ✅ El código ya está commiteado (commit 4f8e55b)
- ✅ No hay cambios sin guardar

**Si hay cambios:**
```bash
git add .
git commit -m "Deploy: Ventas Online"
git push origin main
```

---

### 1.2 Abre Supabase

- ✅ Ve a https://app.supabase.com
- ✅ Login con tu cuenta
- ✅ Selecciona el proyecto "milettis" o el que uses
- ✅ En el menú izquierdo, haz click en "SQL Editor"

---

## FASE 2: APLICAR MIGRACIONES (5 min)

### 2.1 Primera Migración - Campo 'canal'

**En Supabase SQL Editor:**

1. **Haz click en "New query"** (botón arriba)
2. **Copia TODO esto** (sin dejar nada):

```sql
ALTER TABLE ventas
ADD COLUMN canal VARCHAR(20) DEFAULT 'local';

ALTER TABLE ventas
ADD CONSTRAINT ventas_canal_check
CHECK (canal IN ('local', 'online', 'delivery'));

CREATE INDEX idx_ventas_canal
ON ventas(negocio_id, canal, fecha_venta);

CREATE INDEX idx_ventas_canal_metodo_pago
ON ventas(negocio_id, canal, metodo_pago, fecha_venta);

COMMENT ON COLUMN ventas.canal IS 'Channel: local, online, delivery';
```

3. **Pega en el editor** (Ctrl+V)
4. **Haz click en "Run"** (botón play arriba a la derecha)
5. **Espera que aparezca ✅ Success**

**Si sale error:**
- ❌ "column already exists" → Está bien, sigue adelante
- ❌ Otro error → Copia el error exacto y revisa la sintaxis

✅ **Checklist:**
- [ ] Query ejecutada sin errores en rojo
- [ ] Mensaje "Success" aparece

---

### 2.2 Segunda Migración - Categoría "Ventas Online"

**En Supabase SQL Editor:**

1. **Haz click en "New query"** nuevamente
2. **Copia TODO esto:**

```sql
INSERT INTO ingresos_categorias (nombre, emoji, orden, negocio_id)
SELECT 'Ventas Online', '🛒', 2, negocio_id
FROM negocios
WHERE negocio_id NOT IN (
  SELECT DISTINCT negocio_id
  FROM ingresos_categorias
  WHERE nombre = 'Ventas Online'
)
ON CONFLICT DO NOTHING;

SELECT COUNT(*) as resultado FROM ingresos_categorias WHERE nombre = 'Ventas Online';
```

3. **Pega en el editor**
4. **Haz click en "Run"**
5. **Verás un número** (ej: 1 or 3)

✅ **Checklist:**
- [ ] Query ejecutada sin errores
- [ ] Ves un número (indica cuántas se crearon)

---

## FASE 3: VERIFICACIÓN (5 min)

### 3.1 Verifica el campo 'canal'

**Query a ejecutar:**

```sql
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'ventas' AND column_name = 'canal';
```

**Esperado:**
```
canal | character varying | 'local'::character varying
```

✅ **Resultado:** Deberías ver una fila con "canal"

---

### 3.2 Verifica la categoría

**Query:**

```sql
SELECT id, nombre, emoji FROM ingresos_categorias 
WHERE nombre = 'Ventas Online'
LIMIT 1;
```

**Esperado:**
```
id | nombre        | emoji
X  | Ventas Online | 🛒
```

✅ **Resultado:** Debería haber al menos una fila

---

## FASE 4: PRUEBAS EN LA APP (10 min)

### 4.1 Abre la app

- ✅ Ve a tu app (https://milettis-dashboard.vercel.app o tu dominio)
- ✅ Haz login
- ✅ Deberías ver el menú con "Ventas Online" nuevo

**Problema:** No ves "Ventas Online"
- Solución: Limpia caché (Ctrl+Shift+Delete) y recarga

---

### 4.2 Test 1: Venta LOCAL (control)

**Pasos:**
1. **Ve a /ventas** (Ventas, no Online)
2. **Selecciona un producto** (ej: Café)
3. **Cantidad:** 1
4. **Método de Pago:** Efectivo
5. **Monto entregado:** 100
6. **Click en "Crear Venta"**

✅ **Esperado:**
- Aparece en la tabla
- Sin errores
- Stock se deduce (si hay receta)

---

### 4.3 Test 2: Venta ONLINE con EFECTIVO

**Pasos:**
1. **Ve a /ventas-online** (nuevo link en menú)
2. **Deberías ver:**
   - Título "Ventas Online" 🛒
   - Solo 2 métodos de pago (Pago Online, Efectivo)
   - Info box explicando diferencias
3. **Selecciona un producto**
4. **Cantidad:** 1
5. **Método:** **💵 Efectivo**
6. **Monto:** 100
7. **Click en "Crear Venta"**

✅ **Esperado:**
- Venta aparece
- Sin errores
- **Importante:** Ve a /ingresos y verifica que "Ventas Online" aumentó

**Verificar en /ingresos:**
- Deberías ver que la categoría "Ventas Online" mostró el dinero
- (Si estás en el mes actual)

---

### 4.4 Test 3: Venta ONLINE con PAGO ONLINE

**Pasos:**
1. **Ve a /ventas-online**
2. **Selecciona un producto**
3. **Cantidad:** 1
4. **Método:** **💳 Pago Online**
5. **Click en "Crear Venta"**

✅ **Esperado:**
- Venta aparece en tabla
- **Importante:** Ve a /ingresos
- **NO debería aumentar "Ventas Online"** (porque es dinero pendiente)

---

### 4.5 Test 4: Verifica Analytics

**Pasos:**
1. **Ve a /analytics**
2. **Período:** "Este mes"

✅ **Esperado:**
- Ves los productos que vendiste
- **Nuevas columnas:**
  - 🏪 Local (números de la venta local)
  - 🛒 Online (números de las ventas online)
- Los números suman correctamente

---

## FASE 5: DEPLOY A VERCEL (5 min)

**En tu terminal:**

```bash
cd path/to/milettis-tienda/milettis/dashboard

# Verifica que no hay cambios sin guardar
git status

# Push a GitHub (Vercel automáticamente deploya)
git push origin main
```

**Espera a que Vercel termine:**
1. **Ve a** https://vercel.com/dashboard
2. **Busca tu proyecto** "milettis-dashboard"
3. **Verás que está "Building"**
4. **Cuando termine, mostrará ✅**

✅ **Resultado:**
- App en vivo tiene Ventas Online
- /ventas-online funciona
- /analytics muestra ambos canales

---

## ✅ TABLA DE VERIFICACIÓN FINAL

Marca cada uno cuando esté completado:

### BASE DE DATOS
- [ ] Migration 013 ejecutada (campo canal)
- [ ] Migration 014 ejecutada (categoría Ventas Online)
- [ ] Verificación: campo 'canal' existe en tabla ventas
- [ ] Verificación: categoría 'Ventas Online' existe

### FUNCIONALIDAD APP
- [ ] /ventas sigue funcionando igual
- [ ] /ventas-online carga correctamente
- [ ] Puedo crear venta online con Efectivo
- [ ] Puedo crear venta online con Pago Online
- [ ] Formulario muestra solo 2 métodos en Online

### INGRESOS (CRITICAL)
- [ ] Venta local registra en "Ventas en Local"
- [ ] Venta online + Efectivo registra en "Ventas Online"
- [ ] Venta online + Pago Online NO registra ingreso

### ANALYTICS
- [ ] /analytics carga correctamente
- [ ] Muestra columnas 🏪 Local y 🛒 Online
- [ ] Datos de ventas aparecen
- [ ] Porcentajes calculan correctamente

### DEPLOY
- [ ] Código pusheado a GitHub (main branch)
- [ ] Vercel muestra deploy exitoso ✅
- [ ] App en vivo es accesible
- [ ] Nuevas funciones trabajan en producción

---

## 🆘 TROUBLESHOOTING

### Si no ves "Ventas Online" en el menú

```bash
# Limpia todo caché
Ctrl+Shift+Delete  # En la app
```

Luego recarga la página (F5)

---

### Si venta online no registra ingresos

**Verifica en Supabase:**

```sql
-- ¿Existe la categoría?
SELECT COUNT(*) FROM ingresos_categorias WHERE nombre = 'Ventas Online';

-- ¿Qué categorías hay?
SELECT nombre FROM ingresos_categorias ORDER BY nombre;
```

Si no ves "Ventas Online", ejecuta la Migration 014 de nuevo.

---

### Si /analytics no muestra datos

**Soluciones:**
1. Recarga la página (Ctrl+F5)
2. Abre DevTools (F12) → Console y mira si hay errores
3. Crea una venta nueva para que haya datos

---

### Si el deploy falla

```bash
# Verifica que el código está bien
git status
git log --oneline -1

# Si algo está mal, haz commit
git add .
git commit -m "Fix: Ventas Online"
git push origin main
```

Luego ve a Vercel y haz click en "Redeploy"

---

## 🎉 ¡ÉXITO!

Si todos los checkbox de verificación están ✅, **¡tu sistema de Ventas Online está 100% funcional!**

Ahora puedes:
- 📦 Registrar ventas en el local (/ventas)
- 🛒 Registrar ventas online (/ventas-online)
- 💰 Gestionar ingresos por canal
- 📊 Analizar ventas con desglose por canal

---

## 📋 SIGUIENTES PASOS

1. **Entrena a tu equipo** en cómo usar /ventas-online
2. **Monitorea** que los ingresos se registran correctamente
3. **Usa Analytics** para decisiones de negocio
4. **Considera** invertir en marketing online si ves demanda

---

**Documento Creado:** 16 de Abril de 2026  
**Versión del Sistema:** 1.0 - Ventas Online MVP  
**Estado:** ✅ Listo para Producción

**¡Que disfrutes tu nuevo sistema de Ventas Online! 🚀**
