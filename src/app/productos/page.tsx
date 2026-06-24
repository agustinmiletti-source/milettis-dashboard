'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Save, X, Search, Package } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';

interface Producto {
  id: number;
  nombre: string;
  precio_venta: number;
  categoria_id: number | null;
  categoria_nombre: string | null;
  categoria_emoji: string | null;
}

interface Categoria {
  id: number;
  nombre: string;
  emoji: string;
}

function fmt(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);
}

export default function ProductosPage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Alta de producto nuevo
  const [adding, setAdding] = useState(false);
  const [nuevo, setNuevo] = useState({ nombre: '', precio: '', categoria_id: '' });

  // Edición inline
  const [editId, setEditId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({ nombre: '', precio: '', categoria_id: '' });

  const [deleteId, setDeleteId] = useState<number | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch('/api/recetas').then(r => (r.ok ? r.json() : [])).catch(() => []),
      fetch('/api/recetas/categorias').then(r => (r.ok ? r.json() : { categorias: [] })).catch(() => ({ categorias: [] })),
    ])
      .then(([recetasData, catData]) => {
        const lista = Array.isArray(recetasData) ? recetasData : recetasData.recetas || [];
        setProductos(lista);
        setCategorias(catData.categorias || catData || []);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return productos;
    return productos.filter(p => p.nombre.toLowerCase().includes(q));
  }, [productos, search]);

  async function handleCrear() {
    if (!nuevo.nombre.trim()) {
      toast.error('Poné un nombre al producto');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/recetas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: nuevo.nombre.trim(),
          precio_venta: nuevo.precio === '' ? 0 : Math.round(Number(nuevo.precio)) || 0,
          unidades_rinde: 1,
          tipo: 'simple',
          categoria_id: nuevo.categoria_id ? Number(nuevo.categoria_id) : null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || 'No se pudo crear el producto');
        return;
      }
      toast.success('Producto creado');
      setNuevo({ nombre: '', precio: '', categoria_id: '' });
      setAdding(false);
      load();
    } finally {
      setSaving(false);
    }
  }

  function startEdit(p: Producto) {
    setEditId(p.id);
    setEditForm({
      nombre: p.nombre,
      precio: String(p.precio_venta ?? 0),
      categoria_id: p.categoria_id ? String(p.categoria_id) : '',
    });
  }

  async function handleGuardarEdit(id: number) {
    if (!editForm.nombre.trim()) {
      toast.error('El nombre no puede quedar vacío');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/recetas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          nombre: editForm.nombre.trim(),
          precio_venta: editForm.precio === '' ? 0 : Math.round(Number(editForm.precio)) || 0,
          categoria_id: editForm.categoria_id ? Number(editForm.categoria_id) : null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || 'No se pudo guardar');
        return;
      }
      toast.success('Producto actualizado');
      setEditId(null);
      load();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    setSaving(true);
    try {
      const res = await fetch('/api/recetas', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        toast.error('No se pudo eliminar');
        return;
      }
      toast.success('Producto eliminado');
      setDeleteId(null);
      load();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Package className="text-amber-600" size={24} />
            <h1 className="text-2xl font-bold text-gray-900">Productos</h1>
          </div>
          <p className="text-sm text-gray-500">Estos son los productos que aparecen al cargar una venta. Editá el precio cuando cambie.</p>
        </div>
        <button
          onClick={() => { setAdding(a => !a); setEditId(null); }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-amber-600"
        >
          <Plus size={18} />
          Agregar producto
        </button>
      </header>

      {/* Form de alta */}
      {adding && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
            <input
              type="text"
              autoFocus
              value={nuevo.nombre}
              onChange={e => setNuevo({ ...nuevo, nombre: e.target.value })}
              placeholder="Nombre (ej: Medialuna)"
              className="rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min="0"
              value={nuevo.precio}
              onChange={e => setNuevo({ ...nuevo, precio: e.target.value })}
              placeholder="Precio"
              className="rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
            <select
              value={nuevo.categoria_id}
              onChange={e => setNuevo({ ...nuevo, categoria_id: e.target.value })}
              className="rounded-md border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">Sin categoría</option>
              {categorias.map(c => (
                <option key={c.id} value={c.id}>{c.emoji} {c.nombre}</option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                onClick={handleCrear}
                disabled={saving}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-amber-500 px-3 py-2 text-sm font-medium text-white hover:bg-amber-600 disabled:opacity-50"
              >
                <Save size={16} /> Guardar
              </button>
              <button
                onClick={() => { setAdding(false); setNuevo({ nombre: '', precio: '', categoria_id: '' }); }}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-600 hover:bg-gray-100"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Buscador */}
      <div className="relative">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Buscar producto..."
          className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-3 text-sm"
        />
      </div>

      {/* Lista */}
      {loading ? (
        <div className="flex h-48 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-amber-600" />
        </div>
      ) : filtrados.length === 0 ? (
        <EmptyState
          icon={<Package size={40} />}
          title={productos.length === 0 ? 'Todavía no tenés productos' : 'Sin coincidencias'}
          description={productos.length === 0 ? 'Agregá tu primer producto para poder usarlo en las ventas.' : 'Probá con otro nombre.'}
          actionLabel="Agregar producto"
          actionOnClick={() => { setAdding(true); setSearch(''); }}
        />
      ) : (
        <div className="space-y-2">
          {filtrados.map(p => (
            <div key={p.id} className="rounded-lg border border-gray-200 bg-white p-4">
              {editId === p.id ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
                  <input
                    type="text"
                    value={editForm.nombre}
                    onChange={e => setEditForm({ ...editForm, nombre: e.target.value })}
                    className="rounded-md border border-gray-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min="0"
                    value={editForm.precio}
                    onChange={e => setEditForm({ ...editForm, precio: e.target.value })}
                    placeholder="Precio"
                    className="rounded-md border border-gray-300 px-3 py-2 text-sm"
                  />
                  <select
                    value={editForm.categoria_id}
                    onChange={e => setEditForm({ ...editForm, categoria_id: e.target.value })}
                    className="rounded-md border border-gray-300 px-3 py-2 text-sm"
                  >
                    <option value="">Sin categoría</option>
                    {categorias.map(c => (
                      <option key={c.id} value={c.id}>{c.emoji} {c.nombre}</option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleGuardarEdit(p.id)}
                      disabled={saving}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-amber-500 px-3 py-2 text-sm font-medium text-white hover:bg-amber-600 disabled:opacity-50"
                    >
                      <Save size={16} /> Guardar
                    </button>
                    <button
                      onClick={() => setEditId(null)}
                      className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-600 hover:bg-gray-100"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-gray-900">{p.nombre}</p>
                    <p className="text-xs text-gray-500">
                      {p.categoria_emoji || p.categoria_nombre
                        ? `${p.categoria_emoji || ''} ${p.categoria_nombre || ''}`.trim()
                        : 'Sin categoría'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-semibold text-gray-900">{fmt(p.precio_venta || 0)}</span>
                    <button
                      onClick={() => startEdit(p)}
                      className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-amber-600"
                      title="Editar"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      onClick={() => setDeleteId(p.id)}
                      className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                      title="Eliminar"
                    >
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
          title="Eliminar producto"
          message="¿Seguro que querés eliminar este producto? Esta acción no se puede deshacer."
          confirmText="Eliminar"
          onConfirm={() => handleDelete(deleteId)}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </div>
  );
}
