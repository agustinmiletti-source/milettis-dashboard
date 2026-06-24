# 📋 Guía: Cargador Automático de Menú Café

## Descripción
Se ha agregado un endpoint API que permite cargar automáticamente todas las recetas del Menú Café de Miletti's. Esto incluye:

- **☕ Café** (4 productos): Latte, Capuchino, Cortado, Americano
- **🧊 Bebidas Frías** (6 productos): Frappés, exprimidos, licuados, limonadas
- **🥐 Desayunos y Meriendas** (5 productos): Budines, alfajores, infusiones, tostados

**Total: 15 recetas** con precios configurados correctamente.

## ¿Cómo usar?

### Opción 1: Desde la consola del navegador (Recomendado)

1. **Abre la página de recetas:**
   ```
   http://localhost:3000/recetas
   (o en producción: https://milettis-dashboard.vercel.app/recetas)
   ```

2. **Abre la consola del navegador** (F12 → pestaña "Console")

3. **Ejecuta este comando:**
   ```javascript
   fetch('/api/recetas/seed-menu-cafe', { 
     method: 'POST',
     headers: { 'Content-Type': 'application/json' }
   })
   .then(r => r.json())
   .then(d => console.log(d))
   ```

4. **Verás el resultado:**
   ```
   {
     "success": true,
     "insertadas": 15,
     "total": 15,
     "resultados": [...]
   }
   ```

5. **Recarga la página** (F5) para ver las nuevas recetas agrupadas por categoría

### Opción 2: Desde la terminal con curl

```bash
# 1. Obtén tu token de autenticación
# - Abre http://localhost:3000/recetas en el navegador
# - Consola: localStorage.getItem('sb-auth-token')
# - Copia el token

# 2. Ejecuta el comando
curl -X POST http://localhost:3000/api/recetas/seed-menu-cafe \
  -H "Authorization: Bearer TU_TOKEN_AQUI" \
  -H "Content-Type: application/json" \
  -d '{}'
```

## Qué sucede al ejecutar

1. ✅ Crea automáticamente las 3 categorías (si no existen)
2. ✅ Crea todas las 15 recetas con sus precios
3. ✅ Las recetas se agrupan automáticamente en la página por categoría
4. ✅ Si una receta ya existe, la salta (no duplica)

## Estructura de las recetas creadas

Cada receta se crea con:
- **Nombre:** Exacto del menú
- **Tipo:** Simple (sin ingredientes específicos)
- **Precio de venta:** Según el menú original
- **Unidades:** 1 unidad = 1 producto vendido
- **Categoría:** Asignada automáticamente
- **Costo:** 0 (sin especificar, puedes editarlo después)

## Después de cargar

Puedes:
- **Editar costos:** Haz clic en ⚙️ en cada receta para agregar los costos reales
- **Ajustar precios:** Si necesitas cambiar los precios del menú
- **Ver ganancias:** El sistema calcula automáticamente el margen si completas los costos

## Respuesta del endpoint

```json
{
  "success": true,
  "insertadas": 15,           // Cantidad de recetas nuevas creadas
  "total": 15,                // Cantidad total de recetas del menú
  "resultados": [
    {
      "nombre": "Latte",
      "status": "creada",     // "creada", "existe", o "error"
      "precio": 5000
    },
    // ... más recetas
  ]
}
```

## ¿Qué incluye cada categoría?

### ☕ Café
- Latte ($5.000)
- Capuchino ($5.500)
- Cortado ($4.000)
- Americano ($4.500)

### 🧊 Bebidas Frías
- Frappé de Frutilla ($7.000)
- Frappé de Café ($7.000)
- Exprimido de Naranja ($5.500)
- Licuado de Banana ($6.000)
- Limonada ($5.500)
- Limonada con Menta y Jengibre ($6.500)

### 🥐 Desayunos y Meriendas
- Budín de Vainilla o Limón ($4.500)
- Alfajor de Maicena Grande ($5.500)
- Infusión + 3 Chipa ($8.000)
- Infusión + Tostado ($9.000)
- Avocado Toast ($9.000)

## Problemas comunes

### "Error: Not authenticated"
- Asegúrate de estar logueado en la página
- Actualiza la página y reintentar

### "Error de red"
- Verifica que el servidor esté corriendo
- En desarrollo: `npm run dev` en la carpeta dashboard

### La receta ya existe
- Si ejecutas el comando dos veces, no duplicará
- Mostrará "existe" en el resultado

## Código del endpoint

El endpoint está en: `src/app/api/recetas/seed-menu-cafe/route.ts`

Puedes extenderlo para agregar más categorías o productos del menú.

---

**¡Listo!** Ahora tus recetas del Menú Café estarán organizadas y visibles en la sección de Recetas. 🎉
