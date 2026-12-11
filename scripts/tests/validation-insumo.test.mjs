// El insumo sin categoría tiene que poder validarse: los que se importan del
// costeo se crean con categoria_id null y después se editan desde Mercadería.
//   node --test scripts/tests/validation-insumo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

import { InsumoSchema } from '../../src/lib/validation.ts';

const base = {
  nombre: 'Premezcla',
  cantidad: 2.5,
  unidad: 'kg',
  precio_presentacion: 12770,
};

test('un insumo sin categoría (null) es válido', () => {
  const parsed = InsumoSchema.safeParse({ ...base, categoria_id: null });
  assert.equal(parsed.success, true, JSON.stringify(parsed.success ? {} : parsed.error.issues));
});

test('un insumo sin la clave categoria_id también es válido', () => {
  const parsed = InsumoSchema.safeParse(base);
  assert.equal(parsed.success, true);
});

test('un insumo con categoría válida sigue siendo válido', () => {
  const parsed = InsumoSchema.safeParse({ ...base, categoria_id: 7 });
  assert.equal(parsed.success, true);
});

test('una categoría en cero sigue siendo inválida', () => {
  const parsed = InsumoSchema.safeParse({ ...base, categoria_id: 0 });
  assert.equal(parsed.success, false);
});

test('sigue rechazando lo que ya rechazaba', () => {
  assert.equal(InsumoSchema.safeParse({ ...base, categoria_id: null, nombre: '' }).success, false);
  assert.equal(InsumoSchema.safeParse({ ...base, categoria_id: null, cantidad: 0 }).success, false);
  assert.equal(InsumoSchema.safeParse({ ...base, categoria_id: null, precio_presentacion: -1 }).success, false);
  assert.equal(InsumoSchema.safeParse({ ...base, categoria_id: null, unidad: '' }).success, false);
});
