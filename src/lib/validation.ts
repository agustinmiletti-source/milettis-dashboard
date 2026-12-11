import { z } from 'zod';

export const InsumoSchema = z.object({
  nombre: z.string().min(1, "Nombre obligatorio").max(100, "Máximo 100 caracteres"),
  categoria_id: z.number().int().min(1, "Selecciona una categoría").nullable().optional(),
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
  descuento_porcentaje: z.number().min(0, "El descuento no puede ser negativo").max(100, "El descuento no puede superar 100%").optional().default(0),
  metodo_pago: z.enum(['Efectivo', 'Transferencia', 'QR', 'Tarjeta de Debito', 'Tarjeta de Credito', 'Pago Online']).optional(),
  notas: z.string().max(500, "Máximo 500 caracteres").optional(),
  canal: z.enum(['local', 'online', 'delivery']).default('local'),
});

// Mesas y Tickets
export const MesaItemSchema = z.object({
  id: z.string().optional(),
  receta_id: z.number().optional(),
  nombre: z.string().min(1, "Nombre obligatorio").max(100, "Máximo 100 caracteres"),
  cantidad: z.number().min(1, "Cantidad mínima 1").int("Debe ser número entero"),
  precio_unitario: z.number().min(1, "Precio mínimo $1"),
  subtotal: z.number().min(1, "Subtotal mínimo $1"),
});

export const MesaSchema = z.object({
  numero: z.number().min(1, "Mesa número mínimo 1").max(999, "Número máximo 999").int(),
  capacidad: z.number().min(1, "Capacidad mínima 1").int().optional().default(4),
  estado: z.enum(['libre', 'ocupada', 'pagando']).optional().default('libre'),
  items: z.array(MesaItemSchema).optional().default([]),
  total_consumido: z.number().min(0, "No puede ser negativo").optional().default(0),
});

export const TicketSchema = z.object({
  mesa_id: z.number().optional(),
  venta_id: z.number().optional(),
  tipo: z.enum(['mesa', 'mostrador']),
  contenido_html: z.string().min(1, "HTML obligatorio"),
});

export const ImpresadSchema = z.object({
  nombre: z.string().min(1, "Nombre obligatorio").max(100, "Máximo 100 caracteres"),
  tipo: z.enum(['ESCPOS_USB', 'ESCPOS_NETWORK']),
  puerto_usb: z.string().optional(),
  ip_red: z.string().optional(),
  puerto_red: z.number().optional().default(9100),
}).superRefine((data, ctx) => {
  if (data.tipo === 'ESCPOS_USB' && !data.puerto_usb) {
    ctx.addIssue({
      code: 'custom',
      path: ['puerto_usb'],
      message: 'Puerto USB requerido para impresoras USB'
    });
  }
  if (data.tipo === 'ESCPOS_NETWORK' && !data.ip_red) {
    ctx.addIssue({
      code: 'custom',
      path: ['ip_red'],
      message: 'IP requerida para impresoras de red'
    });
  }
});

// Inventario
export const AjusteStockSchema = z.object({
  stock_actual: z.number().min(0, "El stock no puede ser negativo"),
  stock_minimo: z.number().min(0, "No puede ser negativo").optional().default(0),
  punto_reorden: z.number().min(0, "No puede ser negativo").optional().default(0),
});

export const CompraSchema = z.object({
  insumo_id: z.number().min(1, "Selecciona un insumo"),
  cantidad: z.number().min(0.01, "Cantidad debe ser mayor a 0"),
  precio_unitario: z.number().min(0, "El precio no puede ser negativo"),
  proveedor: z.string().max(100, "Máximo 100 caracteres").optional(),
  notas: z.string().max(500, "Máximo 500 caracteres").optional(),
});

export const InventarioMovimientoSchema = z.object({
  insumo_id: z.number().min(1, "Selecciona un insumo"),
  tipo: z.enum(['compra', 'consumo', 'ajuste', 'devolucion']),
  cantidad: z.number().min(0.01, "Cantidad debe ser mayor a 0"),
  stock_anterior: z.number().min(0, "No puede ser negativo"),
  stock_nuevo: z.number().min(0, "No puede ser negativo"),
  origen_id: z.number().optional(),
  origen_tipo: z.enum(['venta', 'compra', 'ajuste']).optional(),
  descripcion: z.string().max(500, "Máximo 500 caracteres").optional(),
});

// Type exports
export type Insumo = z.infer<typeof InsumoSchema>;
export type Receta = z.infer<typeof RecetaSchema>;
export type Mezcla = z.infer<typeof MezclaSchema>;
export type Gasto = z.infer<typeof GastoSchema>;
export type Ingreso = z.infer<typeof IngresoSchema>;
export type VentaItem = z.infer<typeof VentaItemSchema>;
export type Venta = z.infer<typeof VentaSchema>;
export type MesaItem = z.infer<typeof MesaItemSchema>;
export type Mesa = z.infer<typeof MesaSchema>;
export type Ticket = z.infer<typeof TicketSchema>;
export type Impresad = z.infer<typeof ImpresadSchema>;
export type AjusteStock = z.infer<typeof AjusteStockSchema>;
export type Compra = z.infer<typeof CompraSchema>;
export type InventarioMovimiento = z.infer<typeof InventarioMovimientoSchema>;

// Entregas/Delivery Pendientes
export const VentaPendienteSchema = z.object({
  fecha_venta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato: YYYY-MM-DD"),
  items: z.array(VentaItemSchema).min(1, "Agrega al menos 1 item"),
  cliente_nombre: z.string().max(100, "Máximo 100 caracteres").optional(),
  cliente_telefono: z.string().max(20, "Máximo 20 caracteres").optional(),
  tipo: z.enum(['delivery', 'reserva']).default('delivery'),
  notas: z.string().max(500, "Máximo 500 caracteres").optional(),
});

export type VentaPendiente = z.infer<typeof VentaPendienteSchema>;
