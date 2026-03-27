// Types matching Supabase schema
export interface Categoria { id: number; nombre: string; emoji: string; }
export interface Insumo {
  id: number; categoria_id: number; nombre: string; presentacion: string;
  cantidad: number; unidad: string; precio_presentacion: number;
  proveedor: string; notas: string; es_mezcla: boolean; updated_at: string;
}
export interface Mezcla { id: number; nombre: string; insumo_id: number; }
export interface MezclaComponente { id: number; mezcla_id: number; insumo_id: number; gramos: number; }
export interface Receta {
  id: number; nombre: string; costo_envase: number; otros_costos: number;
  precio_venta: number; unidades_rinde: number; unidades_vendidas_dia: number;
}
export interface RecetaIngrediente { id: number; receta_id: number; insumo_id: number; cantidad: number; unidad: string; }
export interface PrecioHistorial { id: number; insumo_id: number; precio_anterior: number; precio_nuevo: number; fecha: string; }

export function getPrecioUnitario(insumo: Insumo): number {
  if (insumo.es_mezcla) return insumo.precio_presentacion;
  if (!insumo.precio_presentacion || !insumo.cantidad) return 0;
  if (insumo.unidad === 'kg' || insumo.unidad === 'l') {
    return insumo.precio_presentacion / insumo.cantidad / 1000;
  }
  return insumo.precio_presentacion / insumo.cantidad;
}
