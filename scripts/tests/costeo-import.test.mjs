// Tests del mapeador del respaldo del costeo a insumos de Mercadería.
//   node --test scripts/tests/costeo-import.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  normalizarNombre,
  mapearUnidad,
  planificarImportacion,
  COSTEO_NOTAS,
} from '../../src/lib/costeo-import.ts';

const costeoItem = (extra) => ({
  name: 'Pollo',
  purchaseQty: 1,
  purchaseUnit: 'kg',
  purchasePrice: 7800,
  yieldPct: 100,
  category: 'food',
  notes: '',
  ...extra,
});

test('mapearUnidad normaliza las unidades del costeo a las de Ops', () => {
  assert.equal(mapearUnidad('kg'), 'kg');
  assert.equal(mapearUnidad('KG'), 'kg');
  assert.equal(mapearUnidad(' g '), 'g');
  assert.equal(mapearUnidad('un'), 'u');
  assert.equal(mapearUnidad('unidad'), 'u');
  assert.equal(mapearUnidad('lt'), 'l');
  assert.equal(mapearUnidad('ml'), 'ml');
  assert.equal(mapearUnidad('docena'), null);
  assert.equal(mapearUnidad(''), null);
  assert.equal(mapearUnidad(undefined), null);
});

test('normalizarNombre ignora mayúsculas, acentos y signos', () => {
  assert.equal(normalizarNombre('Queso Raggianito'), 'queso raggianito');
  assert.equal(normalizarNombre('  Jamón  crudo '), 'jamon crudo');
  assert.equal(normalizarNombre('Queso de barra / feta'), 'queso de barra feta');
  assert.equal(normalizarNombre('Sal fina.'), 'sal fina');
});

test('un insumo existente con otro precio se actualiza', () => {
  const plan = planificarImportacion(
    [costeoItem({ name: 'Queso raggianito', purchasePrice: 29000 })],
    [{ id: 7, nombre: 'Queso Raggianito', cantidad: 1, unidad: 'kg', precio_presentacion: 25000 }]
  );
  assert.equal(plan.filas.length, 1);
  assert.equal(plan.filas[0].accion, 'actualizar');
  assert.equal(plan.filas[0].insumoId, 7);
  assert.equal(plan.filas[0].precio, 29000);
  assert.equal(plan.filas[0].precioAnterior, 25000);
});

test('un insumo idéntico no se toca', () => {
  const plan = planificarImportacion(
    [costeoItem({ name: 'Pan', purchaseQty: 1200, purchaseUnit: 'g', purchasePrice: 3500 })],
    [{ id: 3, nombre: 'Pan', cantidad: 1200, unidad: 'g', precio_presentacion: 3500 }]
  );
  assert.equal(plan.filas[0].accion, 'sin_cambio');
  assert.equal(plan.resumen.sinCambio, 1);
});

test('un insumo que no existe se crea', () => {
  const plan = planificarImportacion([costeoItem({ name: 'Nalga' })], []);
  assert.equal(plan.filas[0].accion, 'crear');
  assert.equal(plan.filas[0].insumoId, null);
  assert.equal(plan.resumen.crear, 1);
});

test('la presentación decimal no se redondea', () => {
  const plan = planificarImportacion(
    [costeoItem({ name: 'Acelga', purchaseQty: 2.5, purchaseUnit: 'kg', purchasePrice: 12770 })],
    []
  );
  assert.equal(plan.filas[0].cantidad, 2.5);
});

test('unidad "un" del costeo se guarda como "u" y cuenta como presentación distinta', () => {
  const plan = planificarImportacion(
    [costeoItem({ name: 'Packaging bowl ensaladas', purchaseQty: 1, purchaseUnit: 'un', purchasePrice: 1000 })],
    [{ id: 9, nombre: 'Packaging bowl ensaladas', cantidad: 1, unidad: 'u', precio_presentacion: 1000 }]
  );
  assert.equal(plan.filas[0].unidad, 'u');
  assert.equal(plan.filas[0].accion, 'sin_cambio');
});

test('cambiar sólo la presentación cuenta como actualización con su motivo', () => {
  const plan = planificarImportacion(
    [costeoItem({ name: 'Sal fina', purchaseQty: 500, purchaseUnit: 'g', purchasePrice: 833 })],
    [{ id: 5, nombre: 'Sal fina', cantidad: 1, unidad: 'kg', precio_presentacion: 833 }]
  );
  assert.equal(plan.filas[0].accion, 'actualizar');
  assert.match(plan.filas[0].motivo, /presentaci/i);
});

test('precio o cantidad inválidos se omiten con motivo', () => {
  const plan = planificarImportacion(
    [
      costeoItem({ name: 'Sin precio', purchasePrice: 0 }),
      costeoItem({ name: 'Cantidad cero', purchaseQty: 0 }),
      costeoItem({ name: 'Unidad rara', purchaseUnit: 'docena' }),
      costeoItem({ name: '   ' }),
    ],
    []
  );
  assert.equal(plan.resumen.omitir, 4);
  for (const fila of plan.filas) {
    assert.equal(fila.accion, 'omitir');
    assert.ok(fila.motivo && fila.motivo.length > 3, `fila ${fila.nombre} sin motivo`);
  }
});

test('nombres repetidos en el archivo se aplican una sola vez', () => {
  const plan = planificarImportacion(
    [costeoItem({ name: 'Pan', purchasePrice: 3500 }), costeoItem({ name: 'pan ', purchasePrice: 9999 })],
    []
  );
  assert.equal(plan.filas[0].accion, 'crear');
  assert.equal(plan.filas[1].accion, 'omitir');
  assert.match(plan.filas[1].motivo, /repetido/i);
  assert.equal(plan.resumen.crear, 1);
});

test('el aviso de repetido muestra los dos precios para poder decidir', () => {
  const plan = planificarImportacion(
    [costeoItem({ name: 'Lechuga', purchasePrice: 2750 }), costeoItem({ name: 'Lechuga', purchasePrice: 4500 })],
    []
  );
  assert.equal(plan.filas[1].accion, 'omitir');
  assert.match(plan.filas[1].motivo, /2\.750/);
  assert.match(plan.filas[1].motivo, /4\.500/);
});

test('el resumen cuenta cada acción y no se rompe con lista vacía', () => {
  const plan = planificarImportacion([], []);
  assert.deepEqual(plan.resumen, { actualizar: 0, crear: 0, sinCambio: 0, omitir: 0 });
  assert.deepEqual(plan.filas, []);
});

test('la nota de origen del insumo creado dice de dónde vino', () => {
  assert.match(COSTEO_NOTAS, /costeo/i);
});
