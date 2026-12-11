// Cálculo por canal de la calculadora de precios: tasa efectiva que descuenta
// cada canal, precio sugerido y —lo que importa acá— cuánto te queda si lo
// vendés al precio que vos elijas.
//
// Contrato: scripts/tests/canales-precio.test.mjs
//   node --test scripts/tests/canales-precio.test.mjs

export type Canal = {
  id: string;
  nombre: string;
  comision: number;    // % base sobre la venta (sin IVA)
  ivaComision: number; // % de IVA aplicado SOBRE la comisión
  publicidad: number;  // % sobre la venta
  impuestos: number;   // % otras retenciones sobre la venta
};

export type CostosReales = {
  envase: number;
  impVenta: number;
  fijoMensual: number;
  unidadesMes: number;
};

export type DesgloseCanal = {
  precio: number;
  tasa: number;
  comisionBase: number;
  ivaComision: number;
  publicidad: number;
  otros: number;
  totalCanal: number;
  impVenta: number;
  envase: number;
  costoFijoUnidad: number;
  costoProducto: number;
  totalDescuentos: number;
  ganancia: number;
  pctGanancia: number;
};

export function redondear(n: number, paso = 50): number {
  return Math.ceil(n / paso) * paso;
}

// Tasa efectiva total que te descuenta el canal (fracción, ej 0.3025 = 30,25%).
export function tasaEfectiva(canal: Canal): number {
  return (canal.comision / 100) * (1 + canal.ivaComision / 100) + canal.publicidad / 100 + canal.impuestos / 100;
}

// Precio al que hay que vender en ese canal para:
//  - 'igualar': que te quede lo mismo que a precio de mostrador → PV*(1-t) = base
//  - 'margen': alcanzar el margen objetivo sobre el precio de venta → (PV*(1-t) - C)/PV = m
// Devuelve 0 cuando el objetivo es imposible (la tasa se come todo el precio).
export function precioSugerido(
  canal: Canal,
  opciones: { modo: 'igualar' | 'margen'; base: number; costo: number; margen: number; redondear: boolean }
): number {
  const t = tasaEfectiva(canal);
  let exacto = 0;

  if (opciones.modo === 'igualar') {
    exacto = t >= 1 ? 0 : (Number(opciones.base) || 0) / (1 - t);
  } else {
    const den = 1 - t - (Number(opciones.margen) || 0);
    exacto = den <= 0 ? 0 : (Number(opciones.costo) || 0) / den;
  }

  if (!Number.isFinite(exacto) || exacto <= 0) return 0;
  return opciones.redondear ? redondear(exacto) : Math.round(exacto);
}

// Desglose completo de una venta a un precio concreto en un canal concreto:
// lo que se lleva el canal, lo que ponés vos (impuesto a la venta, envase, costo
// fijo por unidad, costo del producto) y lo que te queda.
export function desgloseCanal(opciones: {
  precio: number;
  canal: Canal;
  costoProducto: number;
  costos: CostosReales;
}): DesgloseCanal {
  const { canal, costos } = opciones;
  const precio = Number(opciones.precio) || 0;
  const costoProducto = Number(opciones.costoProducto) || 0;
  const t = tasaEfectiva(canal);

  const comisionBase = precio * (canal.comision / 100);
  const ivaComision = comisionBase * (canal.ivaComision / 100);
  const publicidad = precio * (canal.publicidad / 100);
  const otros = precio * (canal.impuestos / 100);
  const totalCanal = precio * t;

  const impVenta = precio * ((costos.impVenta || 0) / 100);
  const envase = costos.envase || 0;
  const costoFijoUnidad = costos.unidadesMes > 0 ? (costos.fijoMensual || 0) / costos.unidadesMes : 0;

  const totalDescuentos = totalCanal + impVenta + envase + costoFijoUnidad + costoProducto;
  const ganancia = precio - totalDescuentos;

  return {
    precio,
    tasa: t,
    comisionBase,
    ivaComision,
    publicidad,
    otros,
    totalCanal,
    impVenta,
    envase,
    costoFijoUnidad,
    costoProducto,
    totalDescuentos,
    ganancia,
    pctGanancia: precio > 0 ? ganancia / precio : 0,
  };
}
