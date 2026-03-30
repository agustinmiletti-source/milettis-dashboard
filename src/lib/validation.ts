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
  costo_envase: z.number().min(0, "No puede ser negativo").optional().default(0),
  otros_costos: z.number().min(0, "No puede ser negativo").optional().default(0),
  precio_venta: z.number().min(0, "No puede ser negativo").optional().default(0),
  unidades_rinde: z.number().min(1, "Debe rendir al menos 1 unidad"),
  unidades_vendidas_dia: z.number().min(0, "No puede ser negativo").optional().default(0),
  ingredientes: z.array(z.object({
    insumo_id: z.number().min(1, "Selecciona un insumo"),
    cantidad: z.number().min(0.01, "Cantidad debe ser mayor a 0"),
    unidad: z.string().min(1),
  })).min(1, "Agrega al menos un ingrediente"),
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

export type Insumo = z.infer<typeof InsumoSchema>;
export type Receta = z.infer<typeof RecetaSchema>;
export type Mezcla = z.infer<typeof MezclaSchema>;
export type Gasto = z.infer<typeof GastoSchema>;
export type Ingreso = z.infer<typeof IngresoSchema>;
