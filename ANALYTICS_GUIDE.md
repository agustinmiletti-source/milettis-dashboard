# 📊 Guía de Análisis de Ventas - Miletti's Dashboard

## ¿Qué es esta nueva sección?

Una herramienta **completa de análisis** que te muestra exactamente cómo y cuándo se venden tus productos. Ideal para:
- 📦 Control de inventario inteligente
- 📈 Identificar productos estrella y rezagados
- ⏰ Planificar horarios de personal
- 🎯 Hacer compras de materias primas más precisas
- 📊 Tomar decisiones basadas en datos

---

## Cómo Acceder

1. **Ve a tu Dashboard** en https://milettis-dashboard.vercel.app
2. **Click en "Análisis"** en el menú lateral (nuevo link)
3. **¡Listo!** Verás todos tus datos de ventas resumidos

```
📊 Análisis
├── Período selector (Hoy / Esta semana / Este mes)
├── KPI Cards (Total productos, unidades, ingresos, estrella)
└── Tabla detallada con todas las estadísticas
```

---

## Qué Ves en la Tabla

### Columnas Principales

| Columna | Significa | Para Qué Sirve |
|---------|-----------|---------------|
| **📦 Producto** | Nombre + Categoría | Identificar el producto |
| **📊 Vendido** | Unidades + Promedio/día | Saber cuánto se vende |
| **💰 Ingresos** | Dinero generado | Ver qué producto genera más ingresos |
| **% Total** | % del ingresos totales | Qué tan importante es este producto |
| **📍 Día Min/Máx** | Días con menos/más ventas | Identificar patrones semanales |
| **⏰ Hora Pico** | Hora con más ventas | Optimizar staffing |
| **📈 Tendencia** | % cambio vs período anterior | ¿Crece o decae? |
| **🎯 Stock Rec.** | Cantidad recomendada | Qué comprar/preparar |
| **⚠️ Alerta** | Estado de rotación | Problema o normal |

---

## Interpretando las Alertas

```
🟢 OK
   └─ Stock normal, ventas estables

🟡 Bajo (Amarillo)
   └─ Stock < 7 días al ritmo actual
   └─ Acción: Considerar comprar pronto

🟠 Crítico (Naranja)
   └─ Stock < 3 días al ritmo actual
   └─ Acción: COMPRAR AHORA

🔴 Parado (Rojo)
   └─ 0 ventas en el período
   └─ Acción: Revisar si está descontinuado
```

---

## Ejemplos Prácticos

### Ejemplo 1: Control de Café
```
Latte - ☕ Café
├─ Vendido: 85 unidades
├─ Día Mínimo: 2 (10-04)
├─ Día Máximo: 12 (15-04)  ← Patrón: martes/viernes son picos
├─ Hora Pico: 14:00 (8 u.)  ← Buscar en la tarde
├─ Stock Recomendado: 18    ← Mantener siempre ~18 en stock
├─ Tendencia: +15%          ← Creciendo: buena noticia
└─ Alerta: 🟢 OK           ← Todo bien
```

**Decisión:** Con 85 ventas en 30 días (2.8/día), comprar café cada 10 días.

---

### Ejemplo 2: Producto Rezagado
```
Budín Limón - 🥐 Desayunos
├─ Vendido: 5 unidades     ← Muy pocas
├─ Día Mínimo: 0 (varios)  ← Muchos días sin ventas
├─ Día Máximo: 2           ← Máximo apenas 2
├─ Hora Pico: 09:00 (1 u.) ← Solo desayuno
├─ Stock Recomendado: 1    ← Casi nada
├─ Tendencia: -40%         ← Cayendo: vendía más antes
└─ Alerta: 🔴 Parado      ← Problema
```

**Decisión:** Consideraría discontinuar o reformular esta receta. No justifica el espacio.

---

### Ejemplo 3: Producto Estrella
```
Cappuccino - ☕ Café
├─ Vendido: 125 unidades   ← Campeón
├─ Día Mínimo: 3           ← Nunca baja
├─ Día Máximo: 18          ← Sube mucho algunos días
├─ Hora Pico: 09:00 (15 u.)← Mañana es CRÍTICA
├─ Stock Recomendado: 14   ← Siempre tener listo
├─ Tendencia: +25%         ← En crecimiento
└─ Alerta: 🟡 Bajo        ← ¡Necesita atención!
```

**Decisiones:**
1. **Personal:** Reforzar turno mañana 8-10 AM (pico Cappuccino)
2. **Stock:** Asegurar 14+ cappuccinos frescos cada mañana
3. **Compras:** Leche debe llegar cada 5-7 días (demanda alta)
4. **Crecimiento:** Es tu producto más vendido - considerar promocionarlo

---

## Cálculo de Stock Recomendado

```
Stock Recomendado = Promedio Diario × 3

Ejemplo:
- Producto X: 30 ventas en 30 días
- Promedio/día: 30 ÷ 30 = 1 unidad/día
- Stock Recomendado: 1 × 3 = 3 unidades

Interpretación:
├─ 3 unidades = 3 días de seguridad
├─ Si no vendes = demora 3 días antes de quedarte sin stock
└─ Tiempo para hacer una compra de emergencia
```

**¿Por qué ×3?** Es un buffer seguro que te permite:
- Absorber picos inesperados
- Tener tiempo para hacer una compra
- No quedarte sin stock por sorpresas

---

## Usar Estos Datos para Mejores Decisiones

### 1. Compras de Materia Prima
```
Antes (adivinanzas):
- ¿Cuánta leche compro? Ni idea, que sea mucho

Después (datos):
- Cappuccino usa X leche/unidad
- Vendo 125 capuccinos/mes = 125 × X leche
- Agregando buffer seguridad = Y leche por compra
- Cada 5-7 días compro Y leche (optimizado)
```

### 2. Planificación de Personal
```
Hora Pico = cuando necesitas más personal

Café:
├─ 09:00 → Pico de mañana (personal en café)
├─ 14:00 → Pico de tarde (personal en pastelería)
└─ 20:00 → Bajo (puede ser 1 persona)

Decisión: Turno fuerte 8 AM - 4 PM
```

### 3. Desarrollo de Producto
```
Tendencia Positiva (+25%):
└─ Invertir: Mejorar receta, promocionar

Tendencia Negativa (-40%):
└─ Revisar: ¿Está muy caro? ¿Mala calidad? ¿Competencia?

Parado (🔴):
└─ Considerar: Discontinuar o reformular
```

### 4. Validar Decisiones
```
"Quiero discontinuar Budín Limón"
├─ Ve a Análisis
├─ Busca "Budín Limón"
└─ ¿0 ventas? ✅ Decisión validada
```

---

## Períodos Disponibles

### 🟢 Hoy (Diario)
- Ideal para: Decisiones operacionales diarias
- Verás: Comportamiento de hoy
- Útil para: Ajustar personal en tiempo real

### 🔵 Esta Semana (Semanal)
- Ideal para: Patrones semanales
- Verás: Días más/menos vendidos
- Útil para: Planificar horarios, staff, compras

### 📊 Este Mes (Mensual)
- Ideal para: Análisis estratégico
- Verás: Tendencias reales, productos rentables
- Útil para: Decisiones de negocio grandes

---

## Casos de Uso Reales

### Caso 1: "Tengo demasiado stock muerto"
```
1. Ve a Análisis → Mensual
2. Ordena por "Stock Rec." ascendente
3. Busca productos con Stock Rec. bajo
4. Si ves muchos 🔴 Parado → Están obsoletos
5. Considera: Descatalogación o reforma
```

### Caso 2: "No sé cuándo hacer compras"
```
1. Ve a Análisis → Mensual
2. Filtra por categoría (ej: Leche)
3. Ve "Promedio/día"
4. Stock Recomendado ÷ Promedio/día = días de stock
5. Si recomendado es 10 y vendo 2/día → cada 5 días
```

### Caso 3: "¿Cómo fue el mes anterior?"
```
1. Ve a Análisis → Selecciona período anterior
2. Compara números con este mes
3. Usa Tendencia (+ o -%) para validar
```

### Caso 4: "¿Cuál es mi producto estrella?"
```
1. Ve a Análisis → Busca KPI "Producto Estrella"
2. O ordena tabla por "Vendido" descendente
3. El primero es tu campeón
```

---

## Próximas Mejoras (Vienen Pronto)

- 📈 **Gráficos de Línea:** Ver ventas diarias de un producto
- 🔥 **Heatmap:** Matriz Hora × Día para identificar picos
- 📊 **Comparativas:** Este mes vs mes anterior
- 💾 **Exportar CSV:** Descargar datos para Excel
- ⚠️ **Alertas Email:** Notificaciones automáticas
- 🔮 **Forecast:** Predicción de ventas 7/30 días

---

## Troubleshooting

### "No veo datos"
```
Posibles causas:
1. No has cargado ventas en ese período
   → Ve a /ventas y agrega algunas
2. El período está en blanco
   → Cambia a "Este mes"
3. Es muy reciente (hoy/semana)
   → Espera a que pasen días
```

### "Los números no coinciden con mis registros"
```
Verificar:
1. ¿Cargaste todas las ventas? (Vendas tiene un campo "items")
2. ¿Los productos tienen receta_id?
3. ¿Las cantidades son correctas?

Si algo no está en "ventas" → no aparecerá en análisis
```

### "Stock Recomendado parece muy alto/bajo"
```
Fórmula: Promedio Diario × 3

Si crees que es incorrecto:
1. Verifica "Promedio/día" (columna: Vendido → segundo número)
2. Multiplícalo mentalmente por 3
3. Si eso es el "Stock Rec." → está correcto

Puedes ajustar el "×3" en futuras versiones
```

---

## Preguntas Frecuentes

**P: ¿Cada cuánto se actualiza?**
A: En tiempo real. Cada vez que haces una venta, los datos se actualizan.

**P: ¿Puedo ver datos históricos?**
A: Sí, cambia el período o usa fechas custom (próximamente).

**P: ¿Qué pasa si cambio la receta de un producto?**
A: Los nuevos datos se mezclan con los viejos en la tabla. Próximamente habrá histórico separado.

**P: ¿Hay un límite de productos?**
A: No, soporta 100+ productos sin problemas.

**P: ¿Puedo exportar esto?**
A: Por ahora solo ves en tabla. CSV viene pronto.

---

## Resumen

✅ **Ahora tienes:**
- Vista completa de qué se vende y cuándo
- Stock recomendado automático
- Alertas visuales para actuar rápido
- Datos para tomar decisiones mejores
- Control real sobre tu inventario

🎯 **Próximo paso:** Abre Analytics y comienza a explorar tus datos.

¿Preguntas? El sistema está diseñado para ser intuitivo - ¡explora sin miedo!

---

**Última actualización:** 15 de abril de 2026  
**Versión:** 1.0 MVP  
**Status:** ✅ Producción
