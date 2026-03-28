# Guia para sacar el maximo provecho a Claude Code
## Para OpsBite y cualquier proyecto futuro

---

## 1. ESTRUCTURA DE PROMPTS EFICIENTES

### ❌ Prompt ineficiente (gasta tokens, resultado impreciso):
```
Quiero que hagas algo con la pagina de login, no se bien que pero
que quede mejor y tambien cambia algunas cosas del sidebar y fijate
si hay errores
```

### ✅ Prompt eficiente (menos tokens, mejor resultado):
```
En src/app/login/page.tsx:
1. Centrar el formulario vertical y horizontalmente
2. Agregar logo de OpsBite arriba del form
3. Cambiar boton de gris a naranja (#F97316)

No tocar el sidebar.
```

### Reglas de oro para prompts:
- **Se especifico**: menciona archivos, colores, tamaños, textos exactos
- **Numera las tareas**: Claude las ejecuta en orden sin perderse
- **Di lo que NO queres**: "No tocar X" evita cambios accidentales
- **Un tema por mensaje**: mejor 3 mensajes claros que 1 mensaje con 10 temas mezclados
- **Da contexto minimo necesario**: no repitas lo que Claude ya sabe del proyecto

---

## 2. COMANDOS UTILES DE CLAUDE CODE

### Basicos que ya conoces:
- Escribir tu pedido y Enter → Claude trabaja
- `git push` → vos lo ejecutas en tu terminal

### Comandos que te van a servir:
- `/clear` → Limpia el contexto. USALO cuando cambias de tema (ej: pasas de arreglar un bug a diseñar una feature nueva). Ahorra muchos tokens.
- `/compact` → Comprime la conversacion para usar menos contexto. Usalo cuando Claude empiece a responder lento o raro.
- `/cost` → Te muestra cuanto llevas gastado en la sesion actual
- `/help` → Lista todos los comandos disponibles

---

## 3. ESTRATEGIAS PARA AHORRAR TOKENS

### A) Divide y conquista
En vez de: "Hace toda la Fase 2"
Mejor: Abri una sesion por cada punto:
- Sesion 1: "Pagina de configuracion" → /clear
- Sesion 2: "Landing page" → /clear
- Sesion 3: "Recuperar contraseña" → /clear

### B) Usa /clear entre tareas
Cada /clear resetea el contexto. Claude no necesita recordar
los 500 mensajes anteriores para cambiar un color de boton.

### C) Da el resultado esperado
```
Quiero que el boton de guardar:
- Diga "Guardar cambios"
- Sea verde (#22C55E)
- Tenga un icono de check a la izquierda
- Al hacer click muestre un toast "Guardado correctamente"
```
Esto es mejor que "mejora el boton de guardar".

### D) Cuando hay un error, copia el error exacto
```
Al hacer click en Guardar me sale este error en consola:
TypeError: Cannot read property 'id' of undefined
at RecetasPage (recetas/page.tsx:45)
```
Esto me permite ir directo al problema sin investigar.

### E) No pidas que "revise todo"
❌ "Fijate si hay errores en toda la app"
✅ "En la pagina de recetas, al agregar un ingrediente, el total no se actualiza"

---

## 4. CLAUDE.MD - EL ARCHIVO MAS IMPORTANTE

Crear un archivo `CLAUDE.md` en la raiz del proyecto. Claude lo lee
automaticamente al iniciar cada sesion. Ahi pones:
- Stack del proyecto
- Estructura de carpetas
- Convenciones de codigo
- Reglas de negocio

Esto AHORRA MUCHISIMOS TOKENS porque Claude no tiene que
redescubrir el proyecto cada vez.

---

## 5. FLUJO DE TRABAJO RECOMENDADO

### Para cada feature nueva:
1. Abri Claude Code
2. Escribi un prompt claro y especifico (ver seccion 1)
3. Claude genera el codigo
4. Vos pusheas: `git push`
5. Probas en https://milettis-dashboard.vercel.app
6. Si hay error: copia el error exacto y pegalo
7. Cuando termines esa feature: `/clear`
8. Siguiente feature

### Para bugs:
1. Copia el error exacto (consola del browser, o screenshot)
2. Indica en que pagina/accion ocurre
3. Claude lo arregla
4. Pusheas y verificas

---

## 6. CUANTO CUESTA ESTO

- Tu plan: $20 USD/mes (Claude Pro)
- Incluye Claude Code sin costo adicional por tokens
- NO pagas API por separado
- El limite es por uso intensivo en picos, pero para
  desarrollo normal no vas a tener problema

---

## 7. TIPS ESPECIFICOS PARA OPSBITE

### Cuando pidas cambios de UI:
```
En la pagina de [nombre] quiero:
- [cambio 1 con detalle exacto]
- [cambio 2 con detalle exacto]
Referencia: [link a diseño o "similar a la pagina de insumos"]
```

### Cuando pidas features nuevas:
```
Nueva feature: [nombre]
- Que hace: [descripcion en 2 lineas]
- Donde va: [pagina nueva o seccion de pagina existente]
- Datos: [que campos tiene, de donde vienen]
- Ejemplo: [caso de uso concreto]
```

### Cuando pidas integraciones:
```
Integrar [servicio] para [proposito].
- Endpoint/API: [cual]
- Cuando se dispara: [accion del usuario]
- Que datos se envian: [cuales]
- Que pasa despues: [resultado esperado]
```

---

## 8. ERRORES COMUNES A EVITAR

1. **No pidas todo junto**: "Hace la landing, el login, el dashboard
   y la integracion con Stripe" → va a ser un desastre

2. **No cambies de tema sin /clear**: si estabas hablando de recetas
   y queres hablar de gastos, hace /clear primero

3. **No repitas contexto**: Claude recuerda todo dentro de la sesion.
   No hace falta decir "como te dije antes..."

4. **No pidas que adivine**: "hacelo lindo" no funciona.
   "Usa bordes redondeados, sombra suave, fondo blanco" si funciona.

5. **No ignores errores**: si algo fallo, no sigas pidiendo features
   nuevas. Arregla primero, despues avanza.

---

## 9. TEMPLATE DE PROMPT PARA COPIAR Y PEGAR

```
## Tarea: [nombre corto]

### Que quiero:
[descripcion en 1-3 lineas]

### Archivos involucrados:
- src/app/[ruta]/page.tsx
- src/app/api/[ruta]/route.ts

### Detalles:
1. [paso o requisito 1]
2. [paso o requisito 2]
3. [paso o requisito 3]

### No hacer:
- [cosa que no queres que cambie]
```

---

## 10. RESUMEN RAPIDO

| Situacion | Que hacer |
|-----------|-----------|
| Feature nueva | Prompt especifico + numerar pasos |
| Bug | Copiar error exacto + indicar pagina |
| Cambio de tema | /clear antes |
| Sesion larga | /compact para comprimir |
| Ver costo | /cost |
| Empezar el dia | Claude lee CLAUDE.md automatico |
