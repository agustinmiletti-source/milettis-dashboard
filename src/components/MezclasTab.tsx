'use client';
import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, X, Save, Layers } from 'lucide-react';
import { toast } from 'sonner';
import { MezclaSchema } from '@/lib/validation';
import { useFormValidation } from '@/hooks/useFormValidation';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ResponsiveTable } from '@/components/ResponsiveTable';
import { EmptyState } from '@/components/EmptyState';

interface Insumo { id: number; nombre: string; precio_unitario: number; es_mezcla: number; }
interface Componente { id: number; mezcla_id: number; insumo_id: number; insumo_nombre: string; gramos: number; precio_por_g: number; }
interface Mezcla { id: number; nombre: string; insumo_id: number; }

function fmt(n: number) { return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 2 }).format(n); }

export default function MezclasTab() {
  const [mezclas, setMezclas] = useState<Mezcla[]>([]);
  const [componentes, setComponentes] = useState<Componente[]>([]);
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [editing, setEditing] = useState<Mezcla | null>(null);
  const [adding, setAdding] = useState(false);
  const [formNombre, setFormNombre] = useState('');
  const [formComps, setFormComps] = useState<{ insumo_id: number; gramos: number }[]>([]);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const { errors, validate } = useFormValidation(MezclaSchema);

  const load = useCallback(() => {
    fetch('/api/mezclas').then(r => { if (r.ok) return r.json(); throw new Error('auth'); }).then(d => { setMezclas(d.mezclas); setComponentes(d.componentes); }).catch(() => {});
    // Las mezclas se pueden usar como componente de otra mezcla (premezcla →
    // masa de pastafrola), así que no se filtran.
    fetch('/api/insumos').then(r => { if (r.ok) return r.json(); throw new Error('auth'); }).then(setInsumos).catch(() => {});
  }, []);

  useEffect(() => { load(); }, [load]);

  function getMezclaComps(mezclaId: number) {
    return componentes.filter(c => c.mezcla_id === mezclaId);
  }

  function getMezclaCost(mezclaId: number) {
    const comps = getMezclaComps(mezclaId);
    const totalG = comps.reduce((s, c) => s + c.gramos, 0);
    const totalCost = comps.reduce((s, c) => s + c.gramos * c.precio_por_g, 0);
    return { totalG, totalCost, costPerKg: totalG > 0 ? (totalCost / totalG) * 1000 : 0, costPerG: totalG > 0 ? totalCost / totalG : 0 };
  }

  function startAdd() {
    setAdding(true); setEditing(null);
    setFormNombre(''); setFormComps([{ insumo_id: insumos[0]?.id || 0, gramos: 0 }]);
  }

  function startEdit(m: Mezcla) {
    setEditing(m); setAdding(false);
    setFormNombre(m.nombre);
    const comps = getMezclaComps(m.id);
    setFormComps(comps.map(c => ({ insumo_id: c.insumo_id, gramos: c.gramos })));
  }

  async function handleSave() {
    try {
      const isEdit = !!editing;
      const validComps = formComps.filter(c => c.insumo_id && c.gramos > 0);
      const payload = { nombre: formNombre, componentes: validComps };
      if (!validate(payload)) return;

      const res = await fetch('/api/mezclas', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isEdit ? { id: editing!.id, ...payload } : payload)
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

      setEditing(null); setAdding(false); load();
      toast.success(isEdit ? 'Mezcla actualizada' : 'Mezcla creada');
    } catch {
      toast.error('Error al guardar la mezcla');
    }
  }

  async function handleDelete() {
    if (deleteConfirm === null) return;
    try {
      const res = await fetch('/api/mezclas', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: deleteConfirm }) });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || 'Error al eliminar la mezcla');
        return;
      }
      setDeleteConfirm(null);
      load();
      toast.success('Mezcla eliminada');
    } catch (error) {
      toast.error('Error al eliminar la mezcla');
    }
  }

  const showForm = editing || adding;

  return (
    <div className="space-y-6">
      {/* Delete confirmation dialog */}
      {deleteConfirm !== null && (
        <ConfirmDialog
          title="Eliminar Mezcla"
          message="¿Estás seguro de que quieres eliminar esta mezcla? Esta acción no se puede deshacer."
          confirmText="Eliminar"
          cancelText="Cancelar"
          isDangerous={true}
          onConfirm={handleDelete}
          onCancel={() => setDeleteConfirm(null)}
        />
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Mezclas y Bases</h1>
          <p className="text-gray-500 text-sm">Definí tus harinas combinadas y su costo/kg</p>
        </div>
        <button onClick={startAdd} className="flex items-center gap-2 bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 text-sm font-medium">
          <Plus size={16} /> Nueva Mezcla
        </button>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4" onClick={() => { setEditing(null); setAdding(false); }}>
          <div className="bg-white rounded-xl p-6 w-full max-w-xl shadow-xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">{editing ? 'Editar Mezcla' : 'Nueva Mezcla'}</h3>
              <button onClick={() => { setEditing(null); setAdding(false); }}><X size={20} className="text-gray-400" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-gray-500">Nombre de la mezcla</label>
                <input value={formNombre} onChange={e => setFormNombre(e.target.value)} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-2 block">Componentes</label>
                {formComps.map((comp, idx) => (
                  <div key={idx} className="flex gap-2 mb-2">
                    <select value={comp.insumo_id} onChange={e => { const nc = [...formComps]; nc[idx].insumo_id = Number(e.target.value); setFormComps(nc); }} className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm">
                      <option value="">Seleccionar insumo...</option>
                      {insumos
                        .filter((i: Insumo) => i.id !== (editing as unknown as { insumo_id?: number } | null)?.insumo_id)
                        .map(i => <option key={i.id} value={i.id}>{i.nombre}{i.es_mezcla ? ' · masa base' : ''}</option>)}
                    </select>
                    <input type="number" value={comp.gramos || ''} onChange={e => { const nc = [...formComps]; nc[idx].gramos = e.target.value === '' ? 0 : Number(e.target.value); setFormComps(nc); }} placeholder="Gramos" className="w-28 border border-gray-200 rounded-lg px-3 py-2 text-sm" />
                    <button onClick={() => setFormComps(formComps.filter((_, i) => i !== idx))} className="p-2 hover:bg-red-50 rounded-lg"><Trash2 size={14} className="text-red-400" /></button>
                  </div>
                ))}
                <button onClick={() => setFormComps([...formComps, { insumo_id: 0, gramos: 0 }])} className="text-sm text-purple-600 hover:text-purple-700 font-medium">+ Agregar componente</button>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => { setEditing(null); setAdding(false); }} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Cancelar</button>
              <button onClick={handleSave} className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700">
                <Save size={16} /> Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mezclas cards or empty state */}
      {mezclas.length === 0 ? (
        <EmptyState
          icon={<Layers size={48} />}
          title="Sin mezclas definidas"
          description="Crea mezclas de harinas u otros ingredientes para facilitar tus recetas"
          actionLabel="Nueva Mezcla"
          actionOnClick={startAdd}
          tips={['Las mezclas agrupan ingredientes en una base reutilizable', 'Útil para combinar harinas (común en panaderías)', 'El costo se calcula automáticamente por kilo']}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {mezclas.map(m => {
          const { totalG, totalCost, costPerKg, costPerG } = getMezclaCost(m.id);
          const comps = getMezclaComps(m.id);
          return (
            <div key={m.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="bg-purple-50 px-4 py-3 border-b border-purple-100 flex items-center justify-between">
                <h3 className="font-semibold text-purple-900">{m.nombre}</h3>
                <div className="flex gap-1">
                  <button onClick={() => startEdit(m)} className="p-1.5 hover:bg-purple-100 rounded-lg"><Pencil size={14} className="text-purple-600" /></button>
                  <button onClick={() => setDeleteConfirm(m.id)} className="p-1.5 hover:bg-red-50 rounded-lg"><Trash2 size={14} className="text-red-400" /></button>
                </div>
              </div>
              <div className="p-4">
                <ResponsiveTable>
                  <table className="w-full text-sm mb-3">
                    <thead>
                      <tr className="text-xs text-gray-500 border-b border-gray-100">
                        <th className="text-left pb-1.5 font-medium whitespace-nowrap">Componente</th>
                        <th className="text-right pb-1.5 font-medium whitespace-nowrap">Gramos</th>
                        <th className="text-right pb-1.5 font-medium whitespace-nowrap">%</th>
                        <th className="text-right pb-1.5 font-medium whitespace-nowrap">Costo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comps.map(c => (
                        <tr key={c.id} className="border-b border-gray-50">
                          <td className="py-1.5 whitespace-nowrap">{c.insumo_nombre}</td>
                          <td className="py-1.5 text-right whitespace-nowrap">{c.gramos}g</td>
                          <td className="py-1.5 text-right text-gray-500 whitespace-nowrap">{totalG > 0 ? ((c.gramos / totalG) * 100).toFixed(1) : 0}%</td>
                          <td className="py-1.5 text-right whitespace-nowrap">{fmt(c.gramos * c.precio_por_g)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ResponsiveTable>
                <div className="bg-purple-50 rounded-lg p-3 flex justify-between items-center">
                  <div>
                    <span className="text-xs text-purple-600 font-medium">TOTAL: </span>
                    <span className="text-sm">{comps.length} componentes, {totalG}g</span>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-purple-700">{fmt(costPerKg)}/kg</div>
                    <div className="text-xs text-purple-500">{fmt(costPerG)}/g</div>
                  </div>
                </div>
              </div>
            </div>
          );
          })}
        </div>
      )}
    </div>
  );
}
