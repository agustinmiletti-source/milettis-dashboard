'use client';
import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Search, X, Save, Package } from 'lucide-react';
import { toast } from 'sonner';
import { InsumoSchema } from '@/lib/validation';
import { useFormValidation } from '@/hooks/useFormValidation';
import { ValidatedInput } from '@/components/ValidatedInput';
import { NumberInput } from '@/components/NumberInput';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ResponsiveTable } from '@/components/ResponsiveTable';
import { EmptyState } from '@/components/EmptyState';

interface Insumo {
  id: number; nombre: string; categoria_id: number; categoria_nombre: string;
  categoria_emoji: string; presentacion: string; cantidad: number; unidad: string;
  precio_presentacion: number; precio_unitario: number; proveedor: string;
  notas: string; es_mezcla: number; updated_at: string;
}

interface Categoria { id: number; nombre: string; emoji: string; }

function fmt(n: number) { return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 2 }).format(n); }

export default function InsumosPage() {
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<number | ''>('');
  const [editing, setEditing] = useState<Insumo | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ nombre: '', categoria_id: 0, presentacion: '', cantidad: 1, unidad: 'g', precio_presentacion: 0, proveedor: '', notas: '' });
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const { errors, validate, clearError } = useFormValidation(InsumoSchema);

  const load = useCallback(() => {
    fetch('/api/insumos').then(r => { if (r.ok) return r.json(); throw new Error('auth'); }).then(setInsumos).catch(() => {});
    fetch('/api/categorias').then(r => { if (r.ok) return r.json(); throw new Error('auth'); }).then(setCategorias).catch(() => {});
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = insumos.filter(i => {
    if (i.es_mezcla) return false;
    if (search && !i.nombre.toLowerCase().includes(search.toLowerCase())) return false;
    if (catFilter && i.categoria_id !== catFilter) return false;
    return true;
  });

  const grouped = filtered.reduce<Record<string, Insumo[]>>((acc, i) => {
    const key = `${i.categoria_emoji} ${i.categoria_nombre}`;
    (acc[key] ||= []).push(i);
    return acc;
  }, {});

  async function handleSave() {
    if (!validate(form)) return;

    try {
      const isEdit = !!editing;
      const res = await fetch('/api/insumos', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isEdit ? { id: editing!.id, ...form } : form)
      });

      if (!res.ok) {
        const data = await res.json();
        if (data.fieldErrors) {
          toast.error('Revisa los errores marcados');
        } else {
          toast.error(data.error || 'Error al guardar');
        }
        return;
      }

      setEditing(null);
      setAdding(false);
      load();
      toast.success(isEdit ? 'Insumo actualizado' : 'Insumo creado');
    } catch {
      toast.error('Error al guardar el insumo');
    }
  }

  async function handleDelete() {
    if (deleteConfirm === null) return;
    try {
      const res = await fetch('/api/insumos', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: deleteConfirm }) });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || 'Error al eliminar el insumo');
        return;
      }
      setDeleteConfirm(null);
      load();
      toast.success('Insumo eliminado');
    } catch (error) {
      toast.error('Error al eliminar el insumo');
    }
  }

  function startEdit(i: Insumo) {
    setEditing(i);
    setForm({ nombre: i.nombre, categoria_id: i.categoria_id, presentacion: i.presentacion, cantidad: i.cantidad, unidad: i.unidad, precio_presentacion: i.precio_presentacion, proveedor: i.proveedor, notas: i.notas });
  }

  function startAdd(categoryId?: number) {
    setAdding(true);
    setEditing(null);
    setForm({ nombre: '', categoria_id: categoryId || categorias[0]?.id || 0, presentacion: '', cantidad: 1, unidad: 'g', precio_presentacion: 0, proveedor: '', notas: '' });
  }

  const showForm = editing || adding;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Lista de Insumos</h1>
          <p className="text-gray-500 text-sm">{insumos.filter(i => !i.es_mezcla).length} insumos cargados</p>
        </div>
        <button onClick={() => startAdd()} className="flex items-center gap-2 bg-amber-600 text-white px-4 py-2 rounded-lg hover:bg-amber-700 text-sm font-medium">
          <Plus size={16} /> Nuevo Insumo
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar insumo..." className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
        </div>
        <select value={catFilter} onChange={e => setCatFilter(e.target.value ? Number(e.target.value) : '')} className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500">
          <option value="">Todas las categorías</option>
          {categorias.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.nombre}</option>)}
        </select>
      </div>

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4" onClick={() => { setEditing(null); setAdding(false); }}>
          <div className="bg-white rounded-xl p-4 sm:p-6 w-full max-w-lg shadow-xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">{editing ? 'Editar Insumo' : 'Nuevo Insumo'}</h3>
              <button onClick={() => { setEditing(null); setAdding(false); }}><X size={20} className="text-gray-400" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="col-span-2">
                <ValidatedInput
                  label="Nombre"
                  value={form.nombre}
                  onChange={e => { setForm({ ...form, nombre: e.target.value }); clearError('nombre'); }}
                  error={errors.nombre}
                  placeholder="Nombre del insumo"
                />
              </div>
              <div>
                <label className={`text-xs font-medium ${errors.categoria_id ? 'text-red-500' : 'text-gray-500'}`}>Categoría</label>
                <select
                  value={form.categoria_id}
                  onChange={e => { setForm({ ...form, categoria_id: Number(e.target.value) }); clearError('categoria_id'); }}
                  className={`w-full border rounded-lg px-3 py-2 text-sm mt-1 ${errors.categoria_id ? 'border-red-500' : 'border-gray-200'}`}
                >
                  <option value="">Seleccionar...</option>
                  {categorias.filter(c => c.nombre !== 'Mezclas y Bases').map(c => <option key={c.id} value={c.id}>{c.emoji} {c.nombre}</option>)}
                </select>
                {errors.categoria_id && <p className="text-red-500 text-xs mt-1">{errors.categoria_id}</p>}
              </div>
              <div>
                <ValidatedInput
                  label="Presentación"
                  value={form.presentacion}
                  onChange={e => { setForm({ ...form, presentacion: e.target.value }); clearError('presentacion'); }}
                  error={errors.presentacion}
                  placeholder="Ej: Bolsa 1 kg"
                />
              </div>
              <div>
                <NumberInput
                  label="Cantidad"
                  value={form.cantidad || ''}
                  onChange={e => { setForm({ ...form, cantidad: e.target.value === '' ? 0 : Number(e.target.value) }); clearError('cantidad'); }}
                  error={errors.cantidad}
                />
              </div>
              <div>
                <label className={`text-xs font-medium ${errors.unidad ? 'text-red-500' : 'text-gray-500'}`}>Unidad</label>
                <select
                  value={form.unidad}
                  onChange={e => { setForm({ ...form, unidad: e.target.value }); clearError('unidad'); }}
                  className={`w-full border rounded-lg px-3 py-2 text-sm mt-1 ${errors.unidad ? 'border-red-500' : 'border-gray-200'}`}
                >
                  <option value="g">g (gramos)</option>
                  <option value="kg">kg (kilos)</option>
                  <option value="ml">ml (mililitros)</option>
                  <option value="l">l (litros)</option>
                  <option value="u">u (unidades)</option>
                </select>
                {errors.unidad && <p className="text-red-500 text-xs mt-1">{errors.unidad}</p>}
              </div>
              <div>
                <NumberInput
                  label="Precio Presentación ($)"
                  value={form.precio_presentacion || ''}
                  onChange={e => { setForm({ ...form, precio_presentacion: e.target.value === '' ? 0 : Number(e.target.value) }); clearError('precio_presentacion'); }}
                  error={errors.precio_presentacion}
                />
              </div>
              <div>
                <ValidatedInput
                  label="Proveedor"
                  value={form.proveedor}
                  onChange={e => { setForm({ ...form, proveedor: e.target.value }); clearError('proveedor'); }}
                  error={errors.proveedor}
                />
              </div>
              <div className="col-span-2">
                <ValidatedInput
                  label="Notas"
                  value={form.notas}
                  onChange={e => { setForm({ ...form, notas: e.target.value }); clearError('notas'); }}
                  error={errors.notas}
                />
              </div>
              {form.precio_presentacion > 0 && form.cantidad > 0 && (
                <div className="col-span-2 bg-amber-50 border border-amber-200 rounded-lg p-3">
                  <span className="text-xs text-amber-700 font-medium">Precio unitario calculado: </span>
                  <span className="text-sm font-bold text-amber-800">
                    {fmt((form.unidad === 'kg' || form.unidad === 'l') ? form.precio_presentacion / form.cantidad / 1000 : form.precio_presentacion / form.cantidad)} / {form.unidad === 'kg' ? 'g' : form.unidad === 'l' ? 'ml' : form.unidad}
                  </span>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => { setEditing(null); setAdding(false); }} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Cancelar</button>
              <button onClick={handleSave} className="flex items-center gap-2 px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700">
                <Save size={16} /> Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation dialog */}
      {deleteConfirm !== null && (
        <ConfirmDialog
          title="Eliminar Insumo"
          message="¿Estás seguro de que quieres eliminar este insumo? Esta acción no se puede deshacer."
          confirmText="Eliminar"
          cancelText="Cancelar"
          isDangerous={true}
          onConfirm={handleDelete}
          onCancel={() => setDeleteConfirm(null)}
        />
      )}

      {/* Table by category or empty state */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Package size={48} />}
          title="Sin insumos cargados"
          description="Crea tu primer insumo para empezar a calcular costos de recetas"
          actionLabel="Nuevo Insumo"
          actionOnClick={() => startAdd()}
          tips={['Los insumos son los ingredientes base de tus recetas', 'Define el precio unitario para calcular costos automáticamente']}
        />
      ) : (
        Object.entries(grouped).map(([cat, items]) => (
          <div key={cat} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="bg-gray-50 px-4 py-2.5 border-b border-gray-200 flex items-center justify-between">
              <h3 className="font-semibold text-sm text-gray-700">{cat}</h3>
              <button onClick={() => startAdd(items[0].categoria_id)} className="flex items-center gap-2 bg-amber-600 text-white px-4 py-1.5 rounded-lg hover:bg-amber-700 text-sm font-medium whitespace-nowrap">
                <Plus size={16} /> Agregar
              </button>
            </div>
            <ResponsiveTable>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-500 text-xs">
                    <th className="text-left px-4 py-2 font-medium whitespace-nowrap">Nombre</th>
                    <th className="text-left px-4 py-2 font-medium whitespace-nowrap">Presentación</th>
                    <th className="text-right px-4 py-2 font-medium whitespace-nowrap">Cantidad</th>
                    <th className="text-center px-4 py-2 font-medium whitespace-nowrap">Unidad</th>
                    <th className="text-right px-4 py-2 font-medium whitespace-nowrap">Precio Present.</th>
                    <th className="text-right px-4 py-2 font-medium whitespace-nowrap">Precio/g-ml-u</th>
                    <th className="text-center px-4 py-2 font-medium whitespace-nowrap">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(i => (
                    <tr key={i.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="px-4 py-2 font-medium whitespace-nowrap">{i.nombre}</td>
                      <td className="px-4 py-2 text-gray-500 whitespace-nowrap">{i.presentacion}</td>
                      <td className="px-4 py-2 text-right whitespace-nowrap">{i.cantidad}</td>
                      <td className="px-4 py-2 text-center whitespace-nowrap">{i.unidad}</td>
                      <td className="px-4 py-2 text-right whitespace-nowrap">{i.precio_presentacion ? fmt(i.precio_presentacion) : <span className="text-red-400">Sin precio</span>}</td>
                      <td className="px-4 py-2 text-right font-medium text-amber-700 whitespace-nowrap">{i.precio_unitario ? fmt(i.precio_unitario) : '-'}</td>
                      <td className="px-4 py-2 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button onClick={() => startEdit(i)} className="p-1.5 hover:bg-gray-100 rounded-lg"><Pencil size={14} className="text-gray-500" /></button>
                          <button onClick={() => setDeleteConfirm(i.id)} className="p-1.5 hover:bg-red-50 rounded-lg"><Trash2 size={14} className="text-red-400" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ResponsiveTable>
          </div>
        ))
      )}
    </div>
  );
}
