// Núcleo determinístico de las preguntas de finanzas. Sin Next, sin Supabase,
// sin IA: recibe filas ya traídas y devuelve números. Todo lo que el usuario ve
// como cifra sale de acá, nunca del modelo de lenguaje.
//
// Los tests corren sin instalar nada:
//   node --test scripts/tests/finanzas-metricas.test.mjs

export type ItemVenta = {
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
};

export type VentaRow = {
  fecha_venta: string | null;
  monto_total: number | null;
  canal: string | null;
  items?: unknown;
};

export type GastoRow = {
  mes: string;
  monto: number | null;
  categoria: string | null;
  tipo: 'fijo' | 'variable' | null;
};

export type ProductoResumen = {
  nombre: string;
  unidades: number;
  facturacion: number;
};

export type ResumenProducto = {
  unidades: number;
  facturacion: number;
  productos: ProductoResumen[];
  porCanal: { local: number; online: number };
  sinCoincidencias: boolean;
  disponibles: string[];
  topDia: { fecha: string; unidades: number } | null;
};

export type ResumenVentas = {
  tickets: number;
  facturacion: number;
  ticketPromedio: number;
  porCanal: { local: number; online: number };
};

export type ResumenGastos = {
  total: number;
  fijos: number;
  variables: number;
  categorias: { nombre: string; total: number; tipo: 'fijo' | 'variable' }[];
};

export type ResumenResultado = {
  resultado: number;
  margenPct: number;
};

const STOPWORDS = new Set([
  'de', 'del', 'la', 'el', 'las', 'los', 'un', 'una', 'unos', 'unas',
  'con', 'sin', 'en', 'por', 'para', 'y', 'o', 'a', 'al', 'que',
]);

// minúsculas, sin acentos, sin signos, espacios colapsados.
export function normalizar(texto: string): string {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(texto: string): string[] {
  return normalizar(texto)
    .split(' ')
    .filter(t => t.length >= 3 && !STOPWORDS.has(t));
}

// "viandas" tiene que encontrar "Vianda Pollo": cada palabra significativa de la
// consulta debe ser prefijo (o continuación) de alguna palabra del producto.
// Así el plural, el singular y los acentos no rompen la búsqueda, pero
// "bebidas" no arrastra "Milanesa".
export function coincideProducto(nombreItem: string, consulta: string): boolean {
  const consultaTokens = tokens(consulta);
  if (consultaTokens.length === 0) return false;

  const itemTokens = tokens(nombreItem);
  if (itemTokens.length === 0) return false;

  return consultaTokens.every(q =>
    itemTokens.some(t => t.startsWith(q) || q.startsWith(t))
  );
}

export function parseItems(items: unknown): ItemVenta[] {
  if (!Array.isArray(items)) return [];

  const parsed: ItemVenta[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const nombre = typeof item.nombre === 'string' ? item.nombre.trim() : '';
    if (!nombre) continue;

    const cantidad = Math.abs(Number(item.cantidad));
    if (!Number.isFinite(cantidad) || cantidad <= 0) continue;

    const precioUnitario = Number(item.precio_unitario);
    const subtotal = Number(item.subtotal);
    const precioSeguro = Number.isFinite(precioUnitario) ? precioUnitario : 0;

    parsed.push({
      nombre,
      cantidad,
      precioUnitario: precioSeguro,
      subtotal: Number.isFinite(subtotal) && subtotal !== 0 ? subtotal : cantidad * precioSeguro,
    });
  }

  return parsed;
}

export function esCanalOnline(canal: string | null | undefined): boolean {
  return canal === 'online' || canal === 'delivery';
}

export function resumenProducto(ventas: VentaRow[], consulta: string): ResumenProducto {
  const porNombre = new Map<string, ProductoResumen>();
  const porDia = new Map<string, number>();
  const nombresVistos = new Map<string, string>();
  let unidades = 0;
  let facturacion = 0;
  const porCanal = { local: 0, online: 0 };

  for (const venta of ventas) {
    for (const item of parseItems(venta.items)) {
      const clave = normalizar(item.nombre);
      if (!nombresVistos.has(clave)) nombresVistos.set(clave, item.nombre);
      if (!coincideProducto(item.nombre, consulta)) continue;

      unidades += item.cantidad;
      facturacion += item.subtotal;

      const acumulado = porNombre.get(clave);
      if (acumulado) {
        acumulado.unidades += item.cantidad;
        acumulado.facturacion += item.subtotal;
      } else {
        porNombre.set(clave, {
          nombre: item.nombre,
          unidades: item.cantidad,
          facturacion: item.subtotal,
        });
      }

      if (esCanalOnline(venta.canal)) porCanal.online += item.cantidad;
      else porCanal.local += item.cantidad;

      if (venta.fecha_venta) {
        const fecha = venta.fecha_venta.slice(0, 10);
        porDia.set(fecha, (porDia.get(fecha) || 0) + item.cantidad);
      }
    }
  }

  const productos = [...porNombre.values()].sort((a, b) => b.unidades - a.unidades);

  let topDia: { fecha: string; unidades: number } | null = null;
  for (const [fecha, cantidad] of porDia) {
    if (!topDia || cantidad > topDia.unidades || (cantidad === topDia.unidades && fecha < topDia.fecha)) {
      topDia = { fecha, unidades: cantidad };
    }
  }

  return {
    unidades,
    facturacion,
    productos,
    porCanal,
    sinCoincidencias: productos.length === 0,
    disponibles: [...nombresVistos.values()],
    topDia,
  };
}

export function rankingProductos(
  ventas: VentaRow[],
  orden: 'unidades' | 'facturacion',
  limite: number
): ProductoResumen[] {
  const porNombre = new Map<string, ProductoResumen>();

  for (const venta of ventas) {
    for (const item of parseItems(venta.items)) {
      const clave = normalizar(item.nombre);
      const acumulado = porNombre.get(clave);
      if (acumulado) {
        acumulado.unidades += item.cantidad;
        acumulado.facturacion += item.subtotal;
      } else {
        porNombre.set(clave, {
          nombre: item.nombre,
          unidades: item.cantidad,
          facturacion: item.subtotal,
        });
      }
    }
  }

  const lista = [...porNombre.values()].sort((a, b) =>
    orden === 'facturacion' ? b.facturacion - a.facturacion : b.unidades - a.unidades
  );

  const tope = Number.isFinite(limite) && limite > 0 ? Math.floor(limite) : 5;
  return lista.slice(0, tope);
}

export function resumenVentas(ventas: VentaRow[]): ResumenVentas {
  let facturacion = 0;
  const porCanal = { local: 0, online: 0 };

  for (const venta of ventas) {
    const monto = Number(venta.monto_total) || 0;
    facturacion += monto;
    if (esCanalOnline(venta.canal)) porCanal.online += monto;
    else porCanal.local += monto;
  }

  const tickets = ventas.length;

  return {
    tickets,
    facturacion,
    ticketPromedio: tickets > 0 ? Math.round(facturacion / tickets) : 0,
    porCanal,
  };
}

export function resumenGastos(gastos: GastoRow[]): ResumenGastos {
  const porCategoria = new Map<string, { nombre: string; total: number; tipo: 'fijo' | 'variable' }>();
  let total = 0;
  let fijos = 0;
  let variables = 0;

  for (const gasto of gastos) {
    const monto = Number(gasto.monto) || 0;
    if (monto === 0) continue;

    const tipo: 'fijo' | 'variable' = gasto.tipo === 'fijo' ? 'fijo' : 'variable';
    const nombre = gasto.categoria || 'Otros';

    total += monto;
    if (tipo === 'fijo') fijos += monto;
    else variables += monto;

    const acumulado = porCategoria.get(nombre);
    if (acumulado) acumulado.total += monto;
    else porCategoria.set(nombre, { nombre, total: monto, tipo });
  }

  return {
    total,
    fijos,
    variables,
    categorias: [...porCategoria.values()].sort((a, b) => b.total - a.total),
  };
}

export function resumenResultado(ingresos: number, gastos: number): ResumenResultado {
  const resultado = (Number(ingresos) || 0) - (Number(gastos) || 0);
  const margenPct = ingresos > 0 ? Math.round((resultado / ingresos) * 1000) / 10 : 0;
  return { resultado, margenPct };
}

export function mesesEnRango(desde: string, hasta: string): string[] {
  const inicio = desde.slice(0, 7);
  const fin = hasta.slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(inicio) || !/^\d{4}-\d{2}$/.test(fin) || inicio > fin) return [];

  const meses: string[] = [];
  let [anio, mes] = inicio.split('-').map(Number);
  const [anioFin, mesFin] = fin.split('-').map(Number);

  while (anio < anioFin || (anio === anioFin && mes <= mesFin)) {
    meses.push(`${anio}-${String(mes).padStart(2, '0')}`);
    mes += 1;
    if (mes > 12) {
      mes = 1;
      anio += 1;
    }
  }

  return meses;
}

// es-AR usa espacio duro (U+00A0) después del símbolo; lo pasamos a espacio
// normal para que la respuesta se pueda testear y copiar.
export function formatearPesos(monto: number): string {
  const valor = Number.isFinite(monto) ? monto : 0;
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  })
    .format(valor)
    .replace(/\u00a0/g, ' ');
}

export function formatearCantidad(cantidad: number): string {
  const valor = Number.isFinite(cantidad) ? cantidad : 0;
  return new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(valor);
}
