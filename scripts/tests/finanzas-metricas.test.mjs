// Tests del núcleo determinístico de preguntas de finanzas.
// Corren con `node --test` (Node 26 ejecuta TypeScript por type stripping):
//   node --test scripts/tests/finanzas-metricas.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  normalizar,
  coincideProducto,
  parseItems,
  resumenProducto,
  rankingProductos,
  resumenVentas,
  resumenGastos,
  resumenResultado,
  mesesEnRango,
  formatearPesos,
  formatearCantidad,
} from '../../src/lib/finanzas-metricas.ts';

const venta = (fecha, monto, canal, items) => ({
  fecha_venta: fecha,
  monto_total: monto,
  canal,
  items,
});

const VENTAS = [
  venta('2026-03-02', 12000, 'local', [
    { nombre: 'Vianda Pollo', cantidad: 2, precio_unitario: 5000, subtotal: 10000 },
    { nombre: 'Café con leche', cantidad: 1, precio_unitario: 2000, subtotal: 2000 },
  ]),
  venta('2026-03-02', 10000, 'online', [
    { nombre: 'Vianda Veggie', cantidad: 1, precio_unitario: 10000, subtotal: 10000 },
  ]),
  venta('2026-03-05', 15000, 'local', [
    { nombre: 'vianda pollo', cantidad: 3, precio_unitario: 5000, subtotal: 15000 },
  ]),
  venta('2026-03-09', 4000, 'local', [
    { nombre: 'Milanesa con papas', cantidad: 1, precio_unitario: 4000, subtotal: 4000 },
  ]),
];

test('normalizar baja a minúsculas, quita acentos y signos', () => {
  assert.equal(normalizar('Café  CON leche!'), 'cafe con leche');
  assert.equal(normalizar('  Viandas/Pollo  '), 'viandas pollo');
  assert.equal(normalizar('Ñoquis'), 'noquis');
});

test('coincideProducto tolera plural, singular y acentos', () => {
  assert.equal(coincideProducto('Vianda Pollo', 'viandas'), true);
  assert.equal(coincideProducto('vianda veggie', 'Vianda'), true);
  assert.equal(coincideProducto('Café con leche', 'cafe'), true);
  assert.equal(coincideProducto('Café con leche', 'CAFÉ'), true);
});

test('coincideProducto no inventa coincidencias', () => {
  assert.equal(coincideProducto('Milanesa con papas', 'viandas'), false);
  assert.equal(coincideProducto('Empanada de carne', 'bebidas'), false);
  // Tokens cortos como preposiciones no arrastran coincidencias.
  assert.equal(coincideProducto('Jugo de naranja', 'de'), false);
});

test('parseItems ignora basura y normaliza cantidades', () => {
  assert.deepEqual(parseItems(null), []);
  assert.deepEqual(parseItems('no soy un array'), []);
  const items = parseItems([
    { nombre: 'Vianda', cantidad: '2', precio_unitario: 1000 },
    { nombre: '', cantidad: 1 },
    { cantidad: 5 },
    null,
  ]);
  assert.equal(items.length, 1);
  assert.equal(items[0].cantidad, 2);
});

test('resumenProducto suma unidades de todas las ventas y separa por canal', () => {
  const r = resumenProducto(VENTAS, 'viandas');
  assert.equal(r.unidades, 6);
  assert.equal(r.facturacion, 35000);
  assert.equal(r.porCanal.local, 5);
  assert.equal(r.porCanal.online, 1);
  assert.equal(r.sinCoincidencias, false);
  // Agrupa por nombre normalizado: "Vianda Pollo" y "vianda pollo" son el mismo.
  const pollo = r.productos.find(p => normalizar(p.nombre) === 'vianda pollo');
  assert.equal(pollo.unidades, 5);
  assert.equal(r.productos.length, 2);
});

test('resumenProducto declara el día de mayor venta del producto', () => {
  const r = resumenProducto(VENTAS, 'vianda pollo');
  assert.deepEqual(r.topDia, { fecha: '2026-03-05', unidades: 3 });
});

test('resumenProducto sin coincidencias lista los productos que sí existen', () => {
  const r = resumenProducto(VENTAS, 'bebidas');
  assert.equal(r.unidades, 0);
  assert.equal(r.facturacion, 0);
  assert.equal(r.sinCoincidencias, true);
  assert.deepEqual(r.disponibles.sort(), ['Café con leche', 'Milanesa con papas', 'Vianda Pollo', 'Vianda Veggie'].sort());
});

test('rankingProductos ordena por unidades y respeta el límite', () => {
  const porUnidades = rankingProductos(VENTAS, 'unidades', 2);
  assert.equal(porUnidades[0].nombre, 'Vianda Pollo');
  assert.equal(porUnidades[0].unidades, 5);
  assert.equal(porUnidades.length, 2);

  const porFacturacion = rankingProductos(VENTAS, 'facturacion', 10);
  assert.equal(porFacturacion[0].facturacion, 25000);
});

test('resumenVentas cuenta tickets, facturación y promedio', () => {
  const r = resumenVentas(VENTAS);
  assert.equal(r.tickets, 4);
  assert.equal(r.facturacion, 41000);
  assert.equal(r.ticketPromedio, 10250);
  assert.equal(r.porCanal.local, 31000);
  assert.equal(r.porCanal.online, 10000);
});

test('resumenVentas con cero tickets no divide por cero', () => {
  const r = resumenVentas([]);
  assert.equal(r.tickets, 0);
  assert.equal(r.facturacion, 0);
  assert.equal(r.ticketPromedio, 0);
});

test('resumenGastos totaliza y separa fijos de variables', () => {
  const r = resumenGastos([
    { mes: '2026-03', monto: 100000, categoria: 'Alquiler', tipo: 'fijo' },
    { mes: '2026-03', monto: 50000, categoria: 'Mercadería', tipo: 'variable' },
    { mes: '2026-03', monto: 60000, categoria: 'Mercadería', tipo: 'variable' },
  ]);
  assert.equal(r.total, 210000);
  assert.equal(r.fijos, 100000);
  assert.equal(r.variables, 110000);
  assert.equal(r.categorias[0].nombre, 'Mercadería');
  assert.equal(r.categorias[0].total, 110000);
});

test('resumenResultado calcula resultado y margen sin explotar con ingresos en cero', () => {
  const r = resumenResultado(41000, 20000);
  assert.equal(r.resultado, 21000);
  assert.equal(r.margenPct, 51.2);

  const vacio = resumenResultado(0, 5000);
  assert.equal(vacio.resultado, -5000);
  assert.equal(vacio.margenPct, 0);
});

test('mesesEnRango lista los meses tocados por el rango', () => {
  assert.deepEqual(mesesEnRango('2026-03-01', '2026-05-31'), ['2026-03', '2026-04', '2026-05']);
  assert.deepEqual(mesesEnRango('2026-03-15', '2026-03-15'), ['2026-03']);
});

test('formato de pesos y cantidades en es-AR', () => {
  assert.equal(formatearPesos(41000), '$ 41.000');
  assert.equal(formatearCantidad(6), '6');
});
