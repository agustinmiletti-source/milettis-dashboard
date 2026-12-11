// Rinde y costo de las masas base (mezclas), y qué hay que escribir cuando
// cambia el precio de una materia prima.
//   node --test scripts/tests/mezclas-costos.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

import { rindeMezcla, calcularMezclas } from '../../src/lib/mezclas-costos.ts';

const insumo = (extra) => ({
  id: 1,
  es_mezcla: false,
  precio_presentacion: 1000,
  cantidad: 1,
  unidad: 'kg',
  ...extra,
});

test('el rinde es la suma de los gramos de los componentes', () => {
  assert.equal(rindeMezcla([{ gramos: 700 }, { gramos: 300 }]), 1000);
  assert.equal(rindeMezcla([]), 0);
  // Basura no rompe el rinde.
  assert.equal(rindeMezcla([{ gramos: 500 }, { gramos: -100 }, { gramos: 'x' }]), 500);
});

test('costo de la mezcla: gramos × precio por gramo de cada insumo', () => {
  // Harina a $1.000 el kg = $1 por gramo. Sal a $500 el kg = $0,50 por gramo.
  const resultado = calcularMezclas({
    mezclas: [{ id: 10, nombre: 'Masa de pizza', insumo_id: 99 }],
    componentes: [
      { mezcla_id: 10, insumo_id: 1, gramos: 700 },
      { mezcla_id: 10, insumo_id: 2, gramos: 300 },
    ],
    insumos: [
      insumo({ id: 1, precio_presentacion: 1000, cantidad: 1, unidad: 'kg' }),
      insumo({ id: 2, precio_presentacion: 500, cantidad: 1, unidad: 'kg' }),
    ],
  });

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].mezclaId, 10);
  assert.equal(resultado[0].insumoId, 99);
  assert.equal(resultado[0].gramos, 1000);
  assert.equal(resultado[0].costo, 850);
  assert.ok(Math.abs(resultado[0].costoPorGramo - 0.85) < 1e-9);
});

test('un insumo cargado en gramos no se divide por 1000', () => {
  const resultado = calcularMezclas({
    mezclas: [{ id: 11, nombre: 'Relleno', insumo_id: 98 }],
    componentes: [{ mezcla_id: 11, insumo_id: 3, gramos: 200 }],
    insumos: [insumo({ id: 3, precio_presentacion: 400, cantidad: 400, unidad: 'g' })],
  });
  // $400 por 400 g = $1 por gramo → 200 g = $200
  assert.equal(resultado[0].costo, 200);
  assert.ok(Math.abs(resultado[0].costoPorGramo - 1) < 1e-9);
});

test('una mezcla dentro de otra mezcla usa su costo por gramo ya calculado', () => {
  const resultado = calcularMezclas({
    mezclas: [{ id: 12, nombre: 'Masa madre', insumo_id: 97 }],
    componentes: [{ mezcla_id: 12, insumo_id: 4, gramos: 300 }],
    insumos: [insumo({ id: 4, es_mezcla: true, precio_presentacion: 2, cantidad: 1, unidad: 'kg' })],
  });
  assert.equal(resultado[0].costo, 600);
  assert.ok(Math.abs(resultado[0].costoPorGramo - 2) < 1e-9);
});

test('un componente que ya no existe se ignora y no rompe el total', () => {
  const resultado = calcularMezclas({
    mezclas: [{ id: 13, nombre: 'Masa', insumo_id: 96 }],
    componentes: [
      { mezcla_id: 13, insumo_id: 1, gramos: 500 },
      { mezcla_id: 13, insumo_id: 555, gramos: 500 },
    ],
    insumos: [insumo({ id: 1, precio_presentacion: 1000, cantidad: 1, unidad: 'kg' })],
  });
  assert.equal(resultado[0].gramos, 500);
  assert.equal(resultado[0].costo, 500);
});

test('una mezcla sin componentes no se toca (no se pone en cero)', () => {
  const resultado = calcularMezclas({
    mezclas: [{ id: 14, nombre: 'Vacía', insumo_id: 95 }],
    componentes: [],
    insumos: [],
  });
  assert.deepEqual(resultado, []);
});

test('mezclas de otras mezclas no se mezclan entre sí', () => {
  const resultado = calcularMezclas({
    mezclas: [
      { id: 1, nombre: 'A', insumo_id: 91 },
      { id: 2, nombre: 'B', insumo_id: 92 },
    ],
    componentes: [
      { mezcla_id: 1, insumo_id: 10, gramos: 100 },
      { mezcla_id: 2, insumo_id: 10, gramos: 900 },
    ],
    insumos: [insumo({ id: 10, precio_presentacion: 2000, cantidad: 1, unidad: 'kg' })],
  });
  assert.equal(resultado.length, 2);
  assert.equal(resultado[0].gramos, 100);
  assert.equal(resultado[0].costo, 200);
  assert.equal(resultado[1].gramos, 900);
  assert.equal(resultado[1].costo, 1800);
});

// ---------- regla de precio unitario (compartida con getPrecioUnitario) ----------
import { precioUnitarioInsumo } from '../../src/lib/mezclas-costos.ts';

test('precio unitario: kg y l se llevan a gramos y mililitros', () => {
  assert.equal(precioUnitarioInsumo({ precio_presentacion: 1000, cantidad: 1, unidad: 'kg' }), 1);
  assert.equal(precioUnitarioInsumo({ precio_presentacion: 1500, cantidad: 1.5, unidad: 'l' }), 1);
  assert.equal(precioUnitarioInsumo({ precio_presentacion: 500, cantidad: 500, unidad: 'g' }), 1);
  assert.equal(precioUnitarioInsumo({ precio_presentacion: 900, cantidad: 3, unidad: 'u' }), 300);
});

test('precio unitario: una masa base devuelve el costo por gramo guardado', () => {
  assert.equal(precioUnitarioInsumo({ es_mezcla: true, precio_presentacion: 0.85, cantidad: 1, unidad: 'kg' }), 0.85);
  assert.equal(precioUnitarioInsumo({ es_mezcla: 1, precio_presentacion: 2.5, cantidad: 1, unidad: 'kg' }), 2.5);
});

test('precio unitario: sin precio o sin cantidad devuelve 0, no Infinity', () => {
  assert.equal(precioUnitarioInsumo({ precio_presentacion: 0, cantidad: 1, unidad: 'kg' }), 0);
  assert.equal(precioUnitarioInsumo({ precio_presentacion: 1000, cantidad: 0, unidad: 'kg' }), 0);
  assert.equal(precioUnitarioInsumo({}), 0);
});
