# 📋 GUÍA PASO A PASO: Aplicar Migraciones y Activar Ventas Online

**⏱️ Tiempo total estimado: 15-20 minutos**

---

## 🟢 PASO 1: Abre Supabase (2 min)

1. **Ve a** https://app.supabase.com
2. **Login** con tu email y contraseña
3. **Selecciona tu proyecto** (el de milettis-tienda)
4. **Ve a la sección SQL Editor** en el menú izquierdo

Deberías ver una interfaz con un editor de SQL en blanco.

---

## 🟢 PASO 2: Ejecuta la Primera Migración (5 min)

**En el editor SQL de Supabase, copia y pega ESTO (todo junto):**

```sql
-- MIGRATION 013: Agregar campo 'canal' a tabla ventas

ALTER TABLE ventas
ADD COLUMN canal VARCHAR(20) DEFAULT 'local';

ALTER TABLE ventas
ADD CONSTRAINT ventas_canal_check
CHECK (canal IN ('local', 'online', 'delivery'));

CREATE INDEX idx_ventas_canal
ON ventas(negocio_id, canal, fecha_venta);

CREATE INDEX idx_ventas_canal_metodo_pago
ON ventas(negocio_id, canal, metodo_pago, fecha_venta);

COMMENT ON COLUMN ventas.canal IS 'Canal: local, online, delivery';
```

**Luego:**
1. **Haz click en el botón "Run"** (arriba a la derecha)
2. **Espera a que termine** (debe decir "Success")
3. **Verifica que no hay errores en rojo**

✅ **Esperado:** Un mensaje verde diciendo "Success" y la cantidad de comandos ejecutados

---

## 🟢 PASO 3: Ejecuta la Segunda Migración (5 min)

**En el mismo editor (borra el anterior), copia y pega ESTO:**

```sql
-- MIGRATION 014: Agregar categoría 'Ventas Online'

INSERT INTO ingresos_categorias (nombre, emoji, orden, negocio_id)
SELECT 'Ventas Online', '🛒', 2, negocio_id
FROM negocios
WHERE negocio_id NOT IN (
  SELECT DISTINCT negocio_id
  FROM ingresos_categorias
  WHERE nombre = 'Ventas Online'
)
ON CONFLICT DO NOTHING;

-- Verificar que se creó
SELECT COUNT(*) as categorias_creadas FROM ingresos_categorias WHERE nombre = 'Ventas Online';
```

**Luego:**
1. **Haz click en "Run"**
2. **Espera a que termine**

✅ **Esperado:** Verás un número (ej: 1, 2, 3) indicando cuántas categorías se crearon

---

## 🟢 PASO 4: Verifica que Todo Está Bien (2 min)

**Ejecuta esta query para verificar:**

```sql
-- Verificar que el campo 'canal' existe
SELECT column_name, data_type 
FROM information_schema.columns
WHERE table_name = 'ventas' AND column_name = 'canal'
LIMIT 1;
```

✅ **Esperado:** Una fila mostrando que existe la columna 'canal'

---

## 🟢 PASO 5: Prueba en la App (5 min)

Ahora vamos a la app y probamos que funciona.

### 5.1 Prueba: Crear venta LOCAL (control)

1. **Abre la app** en https://milettis-dashboard.vercel.app (o tu dominio)
2. **Ve a /ventas** (Ventas - no Ventas Online)
3. **Crea una venta** con:
   - Producto: Cualquiera
   - Cantidad: 1
   - Método: Efectivo
   - Monto entregado: $100
4. **Guarda** haciendo click en "Crear Venta"

✅ **Esperado:** 
- La venta se guarda sin errores
- Aparece en la tabla
- Stock se deduce (si tiene receta)

---

### 5.2 Prueba: Abrir Ventas Online

1. **Ve a /ventas-online** (nueva sección en el menú)
2. **Deberías ver:**
   - Título: "Ventas Online" con icono 🛒
   - Formulario similar al de Ventas
   - Info box explicando "Pago Online" vs "Efectivo"

✅ **Esperado:**
- No hay errores en la página
- Se ve diferente a /ventas (colores emerald)
- El selector de método de pago muestra solo 2 opciones

---

### 5.3 Prueba: Crear venta ONLINE con EFECTIVO

1. **En /ventas-online**, crea una venta:
   - Producto: Cualquiera
   - Cantidad: 1
   - Método: **💵 Efectivo**
   - Monto: $100
2. **Guarda**

✅ **Esperado:**
- La venta se guarda sin errores
- Aparece en la tabla de Ventas Online

**Ahora ve a /ingresos:**
- Deberías ver que **"Ventas Online"** aumentó el monto
- (Si muestra el mes actual, verás el dinero registrado)

---

### 5.4 Prueba: Crear venta ONLINE con PAGO ONLINE

1. **En /ventas-online**, crea otra venta:
   - Producto: Otro producto
   - Cantidad: 1
   - Método: **💳 Pago Online**
   - (NO pide monto entregado porque no es Efectivo)
2. **Guarda**

✅ **Esperado:**
- La venta se guarda sin errores
- Aparece en la tabla de Ventas Online

**Ahora ve a /ingresos:**
- **Ventas Online NO debería aumentar** (porque está pendiente)
- (Es porque "Pago Online" es dinero que aún no recibiste)

---

### 5.5 Prueba: Verificar Analytics

1. **Ve a /analytics**
2. **Selecciona período:** "Este mes"
3. **Verifica que ves dos nuevas columnas:**
   - 🏪 Local (con números de la venta local que creaste)
   - 🛒 Online (con números de las ventas online que creaste)

✅ **Esperado:**
- Aparecen los productos que vendiste
- Muestran unidades por canal
- Muestran % por canal
- Los números suman correctamente

---

## 🟢 PASO 6: Deploy a Vercel (3 min)

Ahora que todo funciona localmente, hay que desplegar a Vercel.

**En tu terminal:**

```bash
cd path/to/milettis-tienda/milettis/dashboard

# Asegúrate de que todo está en git
git status

# Deberías ver "nothing to commit" si ya hiciste commit anteriormente
# Si no, haz:
git add .
git commit -m "Deploy: Ventas Online funcional"

# Sube a GitHub (Vercel automáticamente deploya)
git push origin main
```

**Luego:**
1. **Ve a** https://vercel.com/dashboard
2. **Busca tu proyecto** "milettis-dashboard"
3. **Verás que está deployando**
4. **Espera a que termine** (muestra ✅ Vercel)
5. **Haz click en "Visit"** para ver la app en vivo

✅ **Esperado:**
- Tu app en vivo tiene el nuevo sistema de Ventas Online
- /ventas-online funciona
- /analytics muestra ambos canales

---

## ✅ CHECKLIST DE ÉXITO

Marca cada uno cuando esté listo:

**Base de Datos:**
- [ ] Migration 013 ejecutada sin errores
- [ ] Migration 014 ejecutada sin errores
- [ ] Campo 'canal' existe en tabla ventas
- [ ] Categoría 'Ventas Online' existe

**Funcionalidad en App:**
- [ ] /ventas sigue funcionando igual
- [ ] /ventas-online carga correctamente
- [ ] Puedo crear venta online con Efectivo
- [ ] Puedo crear venta online con Pago Online
- [ ] Stock se deduce en ambas

**Ingresos:**
- [ ] Venta local registra en "Ventas en Local"
- [ ] Venta online + Efectivo registra en "Ventas Online"
- [ ] Venta online + Pago Online NO registra

**Analytics:**
- [ ] /analytics muestra columnas 🏪 Local y 🛒 Online
- [ ] Datos son correctos
- [ ] Porcentajes calculan bien

**Deploy:**
- [ ] Código pusheado a GitHub
- [ ] Vercel muestra deploy exitoso
- [ ] App en vivo funciona

---

## 🆘 ¿ALGO SALIÓ MAL?

### Error al ejecutar migración en Supabase

**Si ves algo en rojo:**

1. **Copia el error**
2. **Ve a SQL Editor**
3. **Borra el código anterior** (selecciona todo, Delete)
4. **Intenta de nuevo con el código exacto**

**Errores comunes:**

| Error | Solución |
|-------|----------|
| "already exists" | El campo ya existe (está bien, sigue adelante) |
| "violates constraint" | Ejecuta el ROLLBACK abajo |
| "syntax error" | Copia el código exactamente (sin cambios) |

**ROLLBACK (solo si es necesario):**
```sql
-- Borrar categoría
DELETE FROM ingresos_categorias WHERE nombre = 'Ventas Online';

-- Borrar campo
ALTER TABLE ventas DROP COLUMN IF EXISTS canal;
```

### Error en la app (/ventas-online no funciona)

**Soluciones:**
1. **Recarga la página:** Ctrl+F5 (limpia caché)
2. **Abre consola:** F12 y mira si hay errores en rojo
3. **Verifica que las migraciones se ejecutaron:** Ve a Supabase SQL Editor

### Las ventas no registran ingresos

**Verifica:**
1. ¿Existe la categoría "Ventas Online"?
   ```sql
   SELECT * FROM ingresos_categorias WHERE nombre = 'Ventas Online' LIMIT 1;
   ```

2. ¿La venta tiene el canal correcto?
   ```sql
   SELECT canal, metodo_pago FROM ventas ORDER BY created_at DESC LIMIT 1;
   ```

---

## 🎉 ¡LISTO!

Si pasaste todo el checklist de éxito, ¡tu sistema de Ventas Online está totalmente funcional!

**Ahora puedes:**
- ✅ Registrar ventas en el local
- ✅ Registrar ventas online
- ✅ Diferenciar ingresos por canal
- ✅ Ver análisis detallado por canal

---

## 📞 SOPORTE

Si necesitas ayuda:

1. **Revisa los errores exactos** (captura de pantalla)
2. **Verifica las migraciones** se ejecutaron sin rojo
3. **Limpia caché del navegador** (Ctrl+Shift+Delete)
4. **Recarga la app** (F5)

¡Está todo listo para funcionar! 🚀
