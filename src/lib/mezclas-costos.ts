// Rinde y costo de las masas base (mezclas). Una mezcla es un conjunto de
// insumos en gramos; su costo por gramo es lo que se guarda en el insumo espejo
// (`precio_presentacion`) para que cualquier receta pueda usar la mezcla con
// gramos exactos.
//
// Este módulo no toca la base: recibe las filas y devuelve qué escribir. Así se
// puede testear sin Supabase.
//
// Contrato: scripts/tests/mezclas-costos.test.mjs
//   node --test scripts/tests/mezclas-costos.test.mjs

import type { Insumo } from './db';

// La regla de precio unitario vive acá (y no en db.ts) para que este módulo no
// dependa de nada en runtime: así los tests lo cargan con node --test sin
// resolver imports relativos. db.ts y el resto del sistema usan esta misma
// función, así que hay una sola implementación.
export function precioUnitarioInsumo(insumo: {
  es_mezcla?: boolean | number | null;
  precio_presentacion?: number | null;
  cantidad?: number | null;
  unidad?: string | null;
}): number {
  if (insumo?.es_mezcla) return Number(insumo.precio_presentacion) || 0;

  const precio = Number(insumo?.precio_presentacion) || 0;
  const cantidad = Number(insumo?.cantidad) || 0;
  if (!precio || !cantidad) return 0;

  const divisor = insumo?.unidad === 'kg' || insumo?.unidad === 'l' ? 1000 : 1;
  return precio / cantidad / divisor;
}

export type ComponenteMezclaInput = { mezcla_id: number; insumo_id: number; gramos: number };
export type MezclaInput = { id: number; nombre: string; insumo_id: number };

export type MezclaCalculada = {
  mezclaId: number;
  nombre: string;
  insumoId: number;
  gramos: number;
  costo: number;
  costoPorGramo: number;
};

type InsumoPrecio = Pick<Insumo, 'id' | 'es_mezcla' | 'precio_presentacion' | 'cantidad' | 'unidad'>;

export function rindeMezcla(componentes: { gramos: number | string }[]): number {
  return (componentes ?? []).reduce((total, c) => {
    const gramos = Number(c?.gramos);
    return total + (Number.isFinite(gramos) && gramos > 0 ? gramos : 0);
  }, 0);
}

// Devuelve sólo las mezclas que tienen algo que actualizar: una mezcla sin
// componentes válidos se deja como está en vez de ponerse en cero.
export function calcularMezclas(input: {
  mezclas: MezclaInput[];
  componentes: ComponenteMezclaInput[];
  insumos: InsumoPrecio[];
}): MezclaCalculada[] {
  const insumosPorId = new Map<number, InsumoPrecio>();
  for (const insumo of input.insumos ?? []) {
    if (insumo?.id != null) insumosPorId.set(Number(insumo.id), insumo);
  }

  const calculadas: MezclaCalculada[] = [];

  for (const mezcla of input.mezclas ?? []) {
    const componentes = (input.componentes ?? []).filter(c => Number(c.mezcla_id) === Number(mezcla.id));

    let gramos = 0;
    let costo = 0;
    for (const componente of componentes) {
      const insumo = insumosPorId.get(Number(componente.insumo_id));
      if (!insumo) continue;

      const gramosComponente = Number(componente.gramos);
      if (!Number.isFinite(gramosComponente) || gramosComponente <= 0) continue;

      gramos += gramosComponente;
      costo += gramosComponente * precioUnitarioInsumo(insumo);
    }

    if (gramos <= 0) continue;

    calculadas.push({
      mezclaId: Number(mezcla.id),
      nombre: mezcla.nombre,
      insumoId: Number(mezcla.insumo_id),
      gramos,
      costo,
      costoPorGramo: costo / gramos,
    });
  }

  return calculadas;
}
