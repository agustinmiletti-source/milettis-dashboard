'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Save, X, Search, Package } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ImportarCosteo } from '@/components/ImportarCosteo';

interface Insumo {
  id: number;
  nombre: string;
  categoria_id: number | null;
  categoria_nombre: string;
  categoria_emoji: string;
  presentacion: string;
  cantidad: number;
  unidad: string;
  precio_presentacion: number;
  precio_unitario: number;
  proveedor?: string;
  notas?: string;
}

interface Categoria { id: number; nombre: string; emoji: string; }

const UNIDADES = ['g', 'kg', 'ml', 'l', 'u'];

function fmt(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);
}
function fmtUnit(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 2 }).format(n);
}

type EditForm = { nombre: string; categoria_id: number; cantidad: string; unidad: string; precio: string };

export function MercaderiaTab({ onChanged }: { onChanged?: () => void }) {
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [adding, setAdding] = useState(false);
  const [nuevo, setNuevo] = useState({ nombre: '', categoria_id: '', cantidad: '1', unidad: 'g', precio: '' });

  const [editId, setEditId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<EditForm>({ nombre: '', categoria_id: 0, cantidad: '1', unidad: 'g', precio: '' });

  const [deleteId, setDeleteId] = useState<number | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch('/api/insumos').then(r => (r.ok ? r.json() : [])).catch(() => []),
      fetch('/api/categorias').then(r => (r.ok ? r.json() : [])).catch(() => []),
    ])
      .then(([ins, cats]) => {
        setInsumos(Array.isArray(ins) ? ins : []);
        setCategorias(Array.isArray(cats) ? cats : []);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return insumos;
    return insumos.filter(i => i.nombre.toLowerCase().includes(q) || i.categoria_nombre.toLowerCase().includes(q));
  }, [insumos, search]);

  function afterChange() {
    load();
    onChanged?.(); // refresca recetas para que los costos se actualicen
  }

  async function handleCrear() {
    if (!nuevo.nombre.trim()) { toast.error('Poné un nombre'); return; }
    if (!nuevo.categoria_id) { toast.error('Elegí una categoría'); return; }
    setBusy(true);
    try {
      const res = await fetch('/api/insumos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: nuevo.nombre.trim(),
          categoria_id: Number(nuevo.categoria_id),
          presentacion: '',
          cantidad: Number(nuevo.cantidad) || 1,
          unidad: nuevo.unidad,
          precio_presentacion: nuevo.precio === '' ? 0 : Math.round(Number(nuevo.precio)) || 0,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || Object.values(data.fieldErrors || {})[0] as string || 'No se pudo crear');
        return;
      }
      toast.success('Insumo agregado');
      setNuevo({ nombre: '', categoria_id: '', cantidad: '1', unidad: 'g', precio: '' });
      setAdding(false);
      afterChange();
    } finally { setBusy(false); }
  }

  function startEdit(i: Insumo) {
    setEditId(i.id);
    setEditForm({
      nombre: i.nombre,
      categoria_id: i.categoria_id ?? 0,
      cantidad: String(i.cantidad ?? 1),
      unidad: i.unidad || 'g',
      precio: String(i.precio_presentacion ?? 0),
    });
  }

  async function handleGuardar(i: Insumo) {
    if (!editForm.nombre.trim()) { toast.error('El nombre no puede quedar vacío'); return; }
    setBusy(true);
    try {
      const res = await fetch('/api/insumos', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: i.id,
          nombre: editForm.nombre.trim(),
          categoria_id: Number(editForm.categoria_id) || null,
          presentacion: i.presentacion || '',
          cantidad: Number(editForm.cantidad) || 1,
          unidad: editForm.unidad,
          precio_presentacion: editForm.precio === '' ? 0 : Math.round(Number(editForm.precio)) || 0,
          proveedor: i.proveedor || '',
          notas: i.notas || '',
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || Object.values(data.fieldErrors || {})[0] as string || 'No se pudo guardar');
        return;
      }
      toast.success('Precio actualizado. Los costos de los productos se recalcularon.');
      setEditId(null);
      afterChange();
    } finally { setBusy(false); }
  }

  async function handleDelete(id: number) {
    setBusy(true);
    try {
      const res = await fetch('/api/insumos', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || 'No se pudo eliminar');
        return;
      }
      toast.success('Insumo eliminado');
      setDeleteId(null);
      afterChange();
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-gray-500">
          Actualizá acá el precio de tu mercadería. El costo de cada producto que lo usa se recalcula solo.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            onClick={() => setAdding(a => !a)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <Plus size={16} /> Agregar insumo
          </button>
          <ImportarCosteo onImported={afterChange} />
        </div>
      </div>

      {adding && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1.5fr_auto_auto_1fr_auto]">
            <input
              type="text" autoFocus value={nuevo.nombre}
              onChange={e => setNuevo({ ...nuevo, nombre: e.target.value })}
              placeholder="Nombre (ej: Harina sin TACC)"
              className="rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
            <select
              value={nuevo.categoria_id}
              onChange={e => setNuevo({ ...nuevo, categoria_id: e.target.value })}
              className="rounded-md border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">Categoría…</option>
              {categorias.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.nombre}</option>)}
            </select>
            <input
              type="number" min="0" value={nuevo.cantidad}
              onChange={e => setNuevo({ ...nuevo, cantidad: e.target.value })}
              placeholder="Cant." className="w-20 rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
            <select
              value={nuevo.unidad}
              onChange={e => setNuevo({ ...nuevo, unidad: e.target.value })}
              className="rounded-md border border-gray-300 px-2 py-2 text-sm"
            >
              {UNIDADES.map(u => <option key={u} value={u}>{u}</option>)}
            </select>
            <input
              type="number" min="0" value={nuevo.precio}
              onChange={e => setNuevo({ ...nuevo, precio: e.target.value })}
              placeholder="Precio $" className="rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button onClick={handleCrear} disabled={busy}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50">
                <Save size={16} />
              </button>
              <button onClick={() => setAdding(false)}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-600 hover:bg-gray-100">
                <X size={16} />
              </button>
            </div>
          </div>
          <p className="mt-2 text-xs text-emerald-700">El precio es por la presentación que comprás (ej: $1.500 por 1 kg). El costo por gramo/ml lo calcula el sistema.</p>
        </div>
      )}

      <div className="relative">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text" value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Buscar insumo..."
          className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-3 text-sm"
        />
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-emerald-600" />
        </div>
      ) : filtrados.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 py-12 text-center text-gray-500">
          <Package size={36} className="mx-auto mb-2 text-gray-300" />
          {insumos.length === 0 ? 'Todavía no cargaste insumos.' : 'Sin coincidencias.'}
        </div>
      ) : (
        <div className="space-y-2">
          {filtrados.map(i => (
            <div key={i.id} className="rounded-lg border border-gray-200 bg-white p-3">
              {editId === i.id ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[2fr_1.5fr_auto_auto_1fr_auto]">
                  <input type="text" value={editForm.nombre}
                    onChange={e => setEditForm({ ...editForm, nombre: e.target.value })}
                    className="rounded-md border border-gray-300 px-3 py-2 text-sm" />
                  <select value={editForm.categoria_id}
                    onChange={e => setEditForm({ ...editForm, categoria_id: Number(e.target.value) })}
                    className="rounded-md border border-gray-300 px-3 py-2 text-sm">
                    {categorias.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.nombre}</option>)}
                  </select>
                  <input type="number" min="0" value={editForm.cantidad}
                    onChange={e => setEditForm({ ...editForm, cantidad: e.target.value })}
                    className="w-20 rounded-md border border-gray-300 px-3 py-2 text-sm" />
                  <select value={editForm.unidad}
                    onChange={e => setEditForm({ ...editForm, unidad: e.target.value })}
                    className="rounded-md border border-gray-300 px-2 py-2 text-sm">
                    {UNIDADES.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                  <input type="number" min="0" value={editForm.precio}
                    onChange={e => setEditForm({ ...editForm, precio: e.target.value })}
                    placeholder="Precio $" className="rounded-md border border-gray-300 px-3 py-2 text-sm" />
                  <div className="flex gap-2">
                    <button onClick={() => handleGuardar(i)} disabled={busy}
                      className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50">
                      <Save size={16} />
                    </button>
                    <button onClick={() => setEditId(null)}
                      className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-600 hover:bg-gray-100">
                      <X size={16} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-gray-900">
                      {i.categoria_emoji} {i.nombre}
                    </p>
                    <p className="text-xs text-gray-500">
                      {fmt(i.precio_presentacion)} por {i.cantidad} {i.unidad}
                      <span className="text-gray-400"> · costo {fmtUnit(i.precio_unitario)}/{i.unidad === 'kg' ? 'g' : i.unidad === 'l' ? 'ml' : i.unidad}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => startEdit(i)} title="Editar precio"
                      className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-emerald-600">
                      <Pencil size={16} />
                    </button>
                    <button onClick={() => setDeleteId(i.id)} title="Eliminar"
                      className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {deleteId !== null && (
        <ConfirmDialog
          title="Eliminar insumo"
          message="¿Seguro? Si está usado en alguna receta, el sistema no te va a dejar borrarlo."
          confirmText="Eliminar"
          onConfirm={() => handleDelete(deleteId)}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </div>
  );
}
