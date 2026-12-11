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


// Orden de cálculo de las mezclas cuando una usa a otra (premezcla → masa de
// pastafrola). Devuelve las que se pueden calcular primero y, aparte, las que
// caen en un ciclo (incluida una mezcla que se contiene a sí misma).
export function resolverOrdenMezclas(input: {
  mezclas: MezclaInput[];
  componentes: ComponenteMezclaInput[];
}): { orden: number[]; ciclos: number[] } {
  const mezclas = input.mezclas ?? [];
  const ids = mezclas.map(m => Number(m.id));
  const mezclaPorInsumo = new Map<number, number>();
  for (const mezcla of mezclas) mezclaPorInsumo.set(Number(mezcla.insumo_id), Number(mezcla.id));

  const dependencias = new Map<number, Set<number>>();
  const dependientes = new Map<number, number[]>();
  for (const id of ids) {
    dependencias.set(id, new Set());
    dependientes.set(id, []);
  }

  for (const componente of input.componentes ?? []) {
    const mezclaId = Number(componente.mezcla_id);
    if (!dependencias.has(mezclaId)) continue;

    const proveedorId = mezclaPorInsumo.get(Number(componente.insumo_id));
    if (proveedorId == null || dependencias.get(mezclaId)!.has(proveedorId)) continue;

    dependencias.get(mezclaId)!.add(proveedorId);
    dependientes.get(proveedorId)!.push(mezclaId);
  }

  const pendientes = new Map<number, number>(ids.map(id => [id, dependencias.get(id)!.size]));
  const listos = ids.filter(id => (pendientes.get(id) || 0) === 0);
  const orden: number[] = [];

  while (listos.length > 0) {
    const id = listos.shift()!;
    orden.push(id);
    for (const dependiente of dependientes.get(id) || []) {
      const restantes = (pendientes.get(dependiente) || 0) - 1;
      pendientes.set(dependiente, restantes);
      if (restantes === 0) listos.push(dependiente);
    }
  }

  return { orden, ciclos: ids.filter(id => !orden.includes(id)) };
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

  const mezclasPorId = new Map<number, MezclaInput>();
  for (const mezcla of input.mezclas ?? []) mezclasPorId.set(Number(mezcla.id), mezcla);

  // Las mezclas se calculan de la base hacia arriba: el costo por gramo de la
  // premezcla recién calculado pisa el precio viejo guardado en su insumo espejo.
  const { orden } = resolverOrdenMezclas(input);
  const gramoCalculadoPorInsumo = new Map<number, number>();
  const calculadas: MezclaCalculada[] = [];

  for (const mezclaId of orden) {
    const mezcla = mezclasPorId.get(mezclaId);
    if (!mezcla) continue;

    const componentes = (input.componentes ?? []).filter(c => Number(c.mezcla_id) === mezclaId);

    let gramos = 0;
    let costo = 0;
    for (const componente of componentes) {
      const gramosComponente = Number(componente.gramos);
      if (!Number.isFinite(gramosComponente) || gramosComponente <= 0) continue;

      const insumoId = Number(componente.insumo_id);
      const recienCalculado = gramoCalculadoPorInsumo.get(insumoId);
      const insumo = insumosPorId.get(insumoId);
      const precioPorGramo = recienCalculado !== undefined
        ? recienCalculado
        : insumo
          ? precioUnitarioInsumo(insumo)
          : null;
      if (precioPorGramo === null) continue;

      gramos += gramosComponente;
      costo += gramosComponente * precioPorGramo;
    }

    if (gramos <= 0) continue;

    const costoPorGramo = costo / gramos;
    gramoCalculadoPorInsumo.set(Number(mezcla.insumo_id), costoPorGramo);
    calculadas.push({
      mezclaId,
      nombre: mezcla.nombre,
      insumoId: Number(mezcla.insumo_id),
      gramos,
      costo,
      costoPorGramo,
    });
  }

  return calculadas;
}
