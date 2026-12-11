import { precioUnitarioInsumo } from './mezclas-costos';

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

// La implementación vive en mezclas-costos.ts para que sea testeable sin
// Supabase y para que exista una sola regla de precio unitario en el sistema.
export function getPrecioUnitario(insumo: Insumo): number {
  return precioUnitarioInsumo(insumo);
}
