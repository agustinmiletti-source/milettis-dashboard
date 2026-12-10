// Mapea el respaldo JSON de la app de costeo (milettis-costos, schemaVersion 11)
// a los insumos de Mercadería de Ops. Sin DOM, sin red, sin base: solo decide
// qué hacer con cada insumo, para que la vista previa y la aplicación usen
// exactamente el mismo plan.
//
// Contrato: scripts/tests/costeo-import.test.mjs
//   node --test scripts/tests/costeo-import.test.mjs

export const COSTEO_NOTAS = 'Importado del costeo (precio de compra)';

export type AccionImport = 'actualizar' | 'crear' | 'sin_cambio' | 'omitir';

export type CosteoItem = {
  name?: string;
  nombre?: string;
  purchaseQty?: number | string;
  purchaseUnit?: string;
  purchasePrice?: number | string;
  yieldPct?: number;
  category?: string;
  notes?: string;
};

export type InsumoOps = {
  id: number;
  nombre: string;
  cantidad: number;
  unidad: string;
  precio_presentacion: number;
};

export type FilaImport = {
  nombre: string;
  cantidad: number;
  unidad: string;
  precio: number;
  precioAnterior: number | null;
  insumoId: number | null;
  accion: AccionImport;
  motivo: string;
};

export type ResumenImport = {
  actualizar: number;
  crear: number;
  sinCambio: number;
  omitir: number;
};

const UNIDADES: Record<string, string> = {
  g: 'g',
  gr: 'g',
  grs: 'g',
  gramo: 'g',
  gramos: 'g',
  kg: 'kg',
  kgs: 'kg',
  kilo: 'kg',
  kilos: 'kg',
  ml: 'ml',
  l: 'l',
  lt: 'l',
  lts: 'l',
  litro: 'l',
  litros: 'l',
  // La UI de Ops usa 'u' para unidad; el costeo escribe 'un'/'unidad'.
  un: 'u',
  u: 'u',
  unidad: 'u',
  unidades: 'u',
};

export function mapearUnidad(unidad: unknown): string | null {
  const clave = String(unidad ?? '').trim().toLowerCase().replace(/\.$/, '');
  return UNIDADES[clave] ?? null;
}

// Mismo criterio que la búsqueda de productos de finanzas: minúsculas, sin
// acentos y sin signos, para que "Queso Raggianito" y "queso raggianito" sean
// el mismo insumo y "Queso de barra / feta" no dependa de la barra.
export function normalizarNombre(nombre: unknown): string {
  return String(nombre ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function numero(valor: unknown): number {
  const n = Number(valor);
  return Number.isFinite(n) ? n : 0;
}

// Para que el aviso de nombre repetido sea accionable hace falta ver los dos
// precios en juego, no sólo cuál gana.
function formatearMonto(monto: number): string {
  return new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(monto);
}

function mismoPrecio(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.01;
}

function motivoActualizacion(precioCambia: boolean, presentacionCambia: boolean): string {
  if (precioCambia && presentacionCambia) return 'cambia el precio y la presentación';
  if (precioCambia) return 'cambia el precio';
  return 'cambia la presentación (cantidad o unidad)';
}

export function planificarImportacion(
  costeoItems: CosteoItem[],
  insumosOps: InsumoOps[]
): { filas: FilaImport[]; resumen: ResumenImport } {
  const porNombre = new Map<string, InsumoOps>();
  for (const insumo of insumosOps) {
    const clave = normalizarNombre(insumo?.nombre);
    if (clave && !porNombre.has(clave)) porNombre.set(clave, insumo);
  }

  const vistos = new Map<string, { nombre: string; precio: number }>();
  const filas: FilaImport[] = [];
  const resumen: ResumenImport = { actualizar: 0, crear: 0, sinCambio: 0, omitir: 0 };

  const omitir = (nombre: string, motivo: string, extra?: Partial<FilaImport>) => {
    filas.push({
      nombre: nombre || '(sin nombre)',
      cantidad: 0,
      unidad: '',
      precio: 0,
      precioAnterior: null,
      insumoId: null,
      accion: 'omitir',
      motivo,
      ...extra,
    });
    resumen.omitir += 1;
  };

  for (const item of costeoItems ?? []) {
    const nombre = String(item?.name ?? item?.nombre ?? '').trim();
    const cantidad = numero(item?.purchaseQty);
    const precio = numero(item?.purchasePrice);
    const unidad = mapearUnidad(item?.purchaseUnit);

    if (!nombre) {
      omitir('', 'el insumo no tiene nombre');
      continue;
    }

    const clave = normalizarNombre(nombre);

    if (vistos.has(clave)) {
      const previo = vistos.get(clave)!;
      omitir(
        nombre,
        `nombre repetido en el archivo: ya se aplicó «${previo.nombre}» a $${formatearMonto(previo.precio)}; este dice $${formatearMonto(precio)}`,
        { cantidad, precio }
      );
      continue;
    }

    if (!unidad) {
      omitir(nombre, `unidad no reconocida: «${String(item?.purchaseUnit ?? '')}»`);
      continue;
    }

    if (cantidad <= 0) {
      omitir(nombre, 'cantidad de la presentación en cero o inválida');
      continue;
    }

    if (precio <= 0) {
      omitir(nombre, 'sin precio de compra cargado');
      continue;
    }

    vistos.set(clave, { nombre, precio });

    const existente = porNombre.get(clave);

    if (!existente) {
      filas.push({
        nombre,
        cantidad,
        unidad,
        precio,
        precioAnterior: null,
        insumoId: null,
        accion: 'crear',
        motivo: 'el insumo no existe en Mercadería',
      });
      resumen.crear += 1;
      continue;
    }

    const precioCambia = !mismoPrecio(precio, numero(existente.precio_presentacion));
    const presentacionCambia =
      unidad !== mapearUnidad(existente.unidad) || Math.abs(cantidad - numero(existente.cantidad)) > 0.0001;

    if (!precioCambia && !presentacionCambia) {
      filas.push({
        nombre,
        cantidad,
        unidad,
        precio,
        precioAnterior: numero(existente.precio_presentacion),
        insumoId: existente.id,
        accion: 'sin_cambio',
        motivo: 'ya estaba igual',
      });
      resumen.sinCambio += 1;
      continue;
    }

    filas.push({
      nombre,
      cantidad,
      unidad,
      precio,
      precioAnterior: numero(existente.precio_presentacion),
      insumoId: existente.id,
      accion: 'actualizar',
      motivo: motivoActualizacion(precioCambia, presentacionCambia),
    });
    resumen.actualizar += 1;
  }

  return { filas, resumen };
}
