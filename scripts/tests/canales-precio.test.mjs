// Tests del cálculo por canal de la calculadora de precios.
//   node --test scripts/tests/canales-precio.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  tasaEfectiva,
  precioSugerido,
  desgloseCanal,
  redondear,
} from '../../src/lib/canales-precio.ts';

const canal = (extra) => ({
  id: 'pedidosya',
  nombre: 'PedidosYa',
  comision: 25,
  ivaComision: 21,
  publicidad: 0,
  impuestos: 0,
  ...extra,
});

const MOSTRADOR = { id: 'mostrador', nombre: 'Mostrador', comision: 0, ivaComision: 0, publicidad: 0, impuestos: 0 };
const SIN_COSTOS = { envase: 0, impVenta: 0, fijoMensual: 0, unidadesMes: 0 };

test('tasaEfectiva suma IVA sobre la comisión, publicidad y otros', () => {
  assert.equal(tasaEfectiva(MOSTRADOR), 0);
  assert.ok(Math.abs(tasaEfectiva(canal()) - 0.3025) < 1e-9);
  // 25% + IVA 21% sobre esa comisión + 5% publicidad + 5% impuestos
  assert.ok(Math.abs(tasaEfectiva(canal({ publicidad: 5, impuestos: 5 })) - 0.4025) < 1e-9);
});

test('redondear sube al múltiplo de 50', () => {
  assert.equal(redondear(1433.69), 1450);
  assert.equal(redondear(1400), 1400);
});

test('precio sugerido en modo igualar deja el mismo neto que el mostrador', () => {
  const igualar = (c) => precioSugerido(c, { modo: 'igualar', base: 1000, costo: 0, margen: 0, redondear: true });

  assert.equal(igualar(MOSTRADOR), 1000);
  assert.equal(igualar(canal()), 1450);
  // Comprobación del neto: 1450 * (1 - 0,3025) ≈ 1011, o sea igual o mejor que 1000.
  const redondeado = desgloseCanal({ precio: 1450, canal: canal(), costoProducto: 0, costos: SIN_COSTOS });
  assert.ok(redondeado.precio - redondeado.totalCanal >= 1000);
});

test('precio sugerido sin redondeo usa el entero más cercano', () => {
  assert.equal(precioSugerido(canal(), { modo: 'igualar', base: 1000, costo: 0, margen: 0, redondear: false }), 1434);
});

test('precio sugerido en modo margen respeta el margen objetivo', () => {
  assert.equal(precioSugerido(MOSTRADOR, { modo: 'margen', base: 0, costo: 300, margen: 0.6, redondear: true }), 750);
  assert.equal(precioSugerido(canal(), { modo: 'margen', base: 0, costo: 300, margen: 0.4, redondear: true }), 1050);
});

test('precio sugerido devuelve 0 cuando el objetivo es imposible', () => {
  // Tasa 30,25% + margen 80% > 100%: no hay precio que lo logre.
  assert.equal(precioSugerido(canal(), { modo: 'margen', base: 0, costo: 300, margen: 0.8, redondear: true }), 0);
  assert.equal(precioSugerido(canal(), { modo: 'igualar', base: 0, costo: 0, margen: 0, redondear: true }), 0);
});

test('desgloseCanal reparte precio, comisión, IVA y ganancia', () => {
  const d = desgloseCanal({ precio: 1450, canal: canal(), costoProducto: 300, costos: SIN_COSTOS });

  assert.equal(d.precio, 1450);
  assert.ok(Math.abs(d.comisionBase - 362.5) < 1e-9);
  assert.ok(Math.abs(d.ivaComision - 76.125) < 1e-9);
  assert.ok(Math.abs(d.totalCanal - 438.625) < 1e-9);
  assert.ok(Math.abs(d.ganancia - 711.375) < 1e-9);
  assert.ok(Math.abs(d.pctGanancia - 0.4906034482758620) < 1e-9);
});

test('desgloseCanal descuenta impuesto a la venta, envase y costo fijo por unidad', () => {
  const d = desgloseCanal({
    precio: 1450,
    canal: canal(),
    costoProducto: 300,
    costos: { envase: 100, impVenta: 5, fijoMensual: 30000, unidadesMes: 1000 },
  });

  assert.ok(Math.abs(d.impVenta - 72.5) < 1e-9);
  assert.equal(d.envase, 100);
  assert.equal(d.costoFijoUnidad, 30);
  assert.ok(Math.abs(d.ganancia - 508.875) < 1e-9);
});

test('en el mostrador lo que queda es el precio menos los costos propios', () => {
  const d = desgloseCanal({ precio: 1000, canal: MOSTRADOR, costoProducto: 400, costos: { ...SIN_COSTOS, envase: 50 } });
  assert.equal(d.totalCanal, 0);
  assert.equal(d.ganancia, 550);
});

test('un precio en cero no rompe ni divide por cero', () => {
  const d = desgloseCanal({ precio: 0, canal: canal(), costoProducto: 300, costos: SIN_COSTOS });
  assert.equal(d.ganancia, -300);
  assert.equal(d.pctGanancia, 0);
});

test('un canal con tasa 100% deja la ganancia en negativo sin explotar', () => {
  const d = desgloseCanal({ precio: 1000, canal: canal({ comision: 100, ivaComision: 0 }), costoProducto: 0, costos: SIN_COSTOS });
  assert.equal(d.totalCanal, 1000);
  assert.equal(d.ganancia, 0);
});

// ---------- matriz plato × canal ----------
import { matrizPlatoCanal } from '../../src/lib/canales-precio.ts';

const PLATOS = [
  { id: 1, nombre: 'Caesar con pollo', precio_venta: 1000, costo_por_unidad: 400 },
  { id: 2, nombre: 'Sin precio', precio_venta: 0, costo_por_unidad: 400 },
  { id: 3, nombre: 'Sin costo', precio_venta: 900, costo_por_unidad: 0 },
];

test('la matriz arma una fila por plato y una celda por canal', () => {
  const filas = matrizPlatoCanal(PLATOS, [MOSTRADOR, canal()], SIN_COSTOS);

  assert.equal(filas.length, 3);
  assert.equal(filas[0].celdas.length, 2);
  assert.equal(filas[0].celdas[0].canalId, 'mostrador');
  assert.equal(filas[0].celdas[1].canalId, 'pedidosya');
});

test('en el mostrador la celda es precio menos costo', () => {
  const filas = matrizPlatoCanal([PLATOS[0]], [MOSTRADOR], SIN_COSTOS);
  assert.equal(filas[0].celdas[0].ganancia, 600);
  assert.ok(Math.abs(filas[0].celdas[0].pctGanancia - 0.6) < 1e-9);
});

test('en un canal con comisión la celda descuenta la tasa', () => {
  const filas = matrizPlatoCanal([PLATOS[0]], [canal()], SIN_COSTOS);
  // 1000 * (1 - 0,3025) - 400
  assert.ok(Math.abs(filas[0].celdas[0].ganancia - 297.5) < 1e-9);
  assert.ok(Math.abs(filas[0].celdas[0].pctGanancia - 0.2975) < 1e-9);
});

test('un plato sin precio o sin costo queda incompleto y sin celdas', () => {
  const filas = matrizPlatoCanal(PLATOS, [MOSTRADOR], SIN_COSTOS);
  assert.equal(filas[1].incompleto, true);
  assert.deepEqual(filas[1].celdas, []);
  assert.equal(filas[2].incompleto, true);
  assert.deepEqual(filas[2].celdas, []);
});

test('la matriz respeta los costos propios (envase, impuesto, fijo por unidad)', () => {
  const filas = matrizPlatoCanal([PLATOS[0]], [MOSTRADOR], { envase: 50, impVenta: 10, fijoMensual: 30000, unidadesMes: 1000 });
  // 1000 - 400 - 100 (10%) - 50 - 30
  assert.equal(filas[0].celdas[0].ganancia, 420);
});
