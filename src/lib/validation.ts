import { z } from 'zod';

export const InsumoSchema = z.object({
  nombre: z.string().min(1, "Nombre obligatorio").max(100, "Máximo 100 caracteres"),
  categoria_id: z.number().min(1, "Selecciona una categoría"),
  presentacion: z.string().max(50, "Máximo 50 caracteres").optional().default(''),
  cantidad: z.number().min(0.01, "La cantidad debe ser mayor a 0"),
  unidad: z.string().min(1, "Selecciona una unidad"),
  precio_presentacion: z.number().min(0, "El precio no puede ser negativo"),
  proveedor: z.string().max(100, "Máximo 100 caracteres").optional().default(''),
  notas: z.string().max(500, "Máximo 500 caracteres").optional().default(''),
});

export const RecetaSchema = z.object({
  nombre: z.string().min(1, "Nombre obligatorio").max(100, "Máximo 100 caracteres"),
  tipo: z.enum(['simple', 'compuesta']).default('simple'),
  costo_envase: z.number().min(0, "No puede ser negativo").optional().default(0),
  otros_costos: z.number().min(0, "No puede ser negativo").optional().default(0),
  precio_venta: z.number().min(0, "No puede ser negativo").optional().default(0),
  unidades_rinde: z.number().min(1, "Debe rendir al menos 1 unidad"),
  unidades_vendidas_dia: z.number().min(0, "No puede ser negativo").optional().default(0),
  ingredientes: z.array(z.object({
    insumo_id: z.number().min(1, "Selecciona un insumo"),
    cantidad: z.number().min(0.01, "Cantidad debe ser mayor a 0"),
    unidad: z.string().min(1),
  })).optional().default([]),
  composiciones: z.array(z.object({
    receta_id: z.number().min(1, "Selecciona una receta"),
    cantidad: z.number().min(0.01, "Cantidad debe ser mayor a 0"),
  })).optional().default([]),
}).superRefine((data, ctx) => {
  if (data.tipo === 'simple' && (!data.ingredientes || data.ingredientes.length === 0)) {
    ctx.addIssue({
      code: 'custom',
      path: ['ingredientes'],
      message: 'Agrega al menos un ingrediente'
    });
  }

  if (data.tipo === 'compuesta') {
    const tieneComponentes = data.composiciones && data.composiciones.length > 0;
    const tieneIngredientes = data.ingredientes && data.ingredientes.length > 0;

    if (!tieneComponentes && !tieneIngredientes) {
      ctx.addIssue({
        code: 'custom',
        path: ['composiciones'],
        message: 'Agrega al menos un componente o un ingrediente'
      });
    }
  }

  if (data.tipo === 'simple' && data.composiciones && data.composiciones.length > 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['composiciones'],
      message: 'Las recetas simples no pueden tener componentes'
    });
  }

  // Prevent duplicates in composiciones
  const ids = data.composiciones?.map(c => c.receta_id) || [];
  if (new Set(ids).size !== ids.length) {
    ctx.addIssue({
      code: 'custom',
      path: ['composiciones'],
      message: 'No puedes agregar la misma receta dos veces'
    });
  }
});

export const MezclaSchema = z.object({
  nombre: z.string().min(1, "Nombre obligatorio").max(100, "Máximo 100 caracteres"),
  componentes: z.array(z.object({
    insumo_id: z.number().min(1, "Selecciona un insumo"),
    gramos: z.number().min(0.01, "Gramos debe ser mayor a 0"),
  })).min(1, "Agrega al menos un componente"),
});

export const GastoSchema = z.object({
  mes: z.string().regex(/^\d{4}-\d{2}$/, "Formato: YYYY-MM"),
  monto: z.number().min(0, "El monto no puede ser negativo"),
  notas: z.string().max(200, "Máximo 200 caracteres").optional().default(''),
});

export const IngresoSchema = z.object({
  mes: z.string().regex(/^\d{4}-\d{2}$/, "Formato: YYYY-MM"),
  monto: z.number().min(0, "El monto no puede ser negativo"),
  notas: z.string().max(200, "Máximo 200 caracteres").optional().default(''),
});

export const FudoWebhookSchema = z.object({
  ticket_id: z.string().min(1, "ID de ticket requerido"),
  timestamp: z.string().datetime("Timestamp inválido"),
  total: z.number().int().positive("Total debe ser positivo"),
  items: z.array(z.object({
    nombre: z.string().min(1, "Nombre del item requerido"),
    cantidad: z.number().int().positive("Cantidad debe ser positiva"),
    precio_unitario: z.number().int().positive("Precio unitario debe ser positivo"),
  })).min(1, "Al menos un item requerido"),
  negocio_id: z.number().int().optional(),
});

export const FudoSyncSchema = z.object({
  mes: z.string().regex(/^\d{4}-\d{2}$/, "Formato: YYYY-MM"),
  fuerza_resync: z.boolean().optional().default(false),
});

export const VentaItemSchema = z.object({
  receta_id: z.number().optional(),
  nombre: z.string().min(1, "Nombre del producto requerido").max(100, "Máximo 100 caracteres"),
  cantidad: z.number().int().positive("Cantidad debe ser mayor a 0"),
  precio_unitario: z.number().int().positive("Precio debe ser mayor a 0"),
  subtotal: z.number().int().optional(),
});

export const VentaSchema = z.object({
  fecha_venta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato: YYYY-MM-DD"),
  items: z.array(VentaItemSchema).min(1, "Agrega al menos 1 item"),
  metodo_pago: z.enum(['efectivo', 'tarjeta', 'transferencia']).optional(),
  notas: z.string().max(500, "Máximo 500 caracteres").optional(),
});

export type Insumo = z.infer<typeof InsumoSchema>;
export type Receta = z.infer<typeof RecetaSchema>;
export type Mezcla = z.infer<typeof MezclaSchema>;
export type Gasto = z.infer<typeof GastoSchema>;
export type Ingreso = z.infer<typeof IngresoSchema>;
export type FudoWebhook = z.infer<typeof FudoWebhookSchema>;
export type FudoSync = z.infer<typeof FudoSyncSchema>;
export type VentaItem = z.infer<typeof VentaItemSchema>;
export type Venta = z.infer<typeof VentaSchema>;
