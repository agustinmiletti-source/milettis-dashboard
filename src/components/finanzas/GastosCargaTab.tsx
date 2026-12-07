'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, DollarSign, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { GastoFotoModal } from '@/components/GastoFotoModal';

interface Entrada { id: number; monto: number; fecha: string | null; notas: string; }
interface GastoCategoria {
  id: number;
  nombre: string;
  emoji: string;
  tipo: string;
  monto: number;
  gastoCount: number;
  entradas: Entrada[];
}

const MESES: Record<string, string> = {
  '01': 'Enero', '02': 'Febrero', '03': 'Marzo', '04': 'Abril', '05': 'Mayo', '06': 'Junio',
  '07': 'Julio', '08': 'Agosto', '09': 'Septiembre', '10': 'Octubre', '11': 'Noviembre', '12': 'Diciembre',
};
const formatMes = (mes: string) => { const [y, m] = mes.split('-'); return `${MESES[m] || m} ${y}`; };
const getCurrentMonth = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`; };
const getHoy = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };
function prevMonth(mes: string) { const [y, m] = mes.split('-').map(Number); const d = new Date(y, m - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
function nextMonth(mes: string) { const [y, m] = mes.split('-').map(Number); const d = new Date(y, m, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
function fmt(n: number) { return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n); }
function fechaCorta(f: string | null) {
  if (!f) return '—';
  const [y, m, d] = f.split('-');
  return `${d}/${m}/${y.slice(2)}`;
}

export default function GastosCargaTab() {
  const [mes, setMes] = useState(getCurrentMonth());
  const [categorias, setCategorias] = useState<GastoCategoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [deleteCat, setDeleteCat] = useState<{ id: number; nombre: string } | null>(null);
  const [showFoto, setShowFoto] = useState(false);

  const [tipo, setTipo] = useState('');
  const [clasif, setClasif] = useState<'fijo' | 'variable'>('variable');
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(getHoy());
  const [notas, setNotas] = useState('');

  const [showClasif, setShowClasif] = useState(false);
  const [savingClasif, setSavingClasif] = useState<number | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    fetch(`/api/gastos?mes=${mes}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (d) setCategorias(d.categorias || []); })
      .finally(() => setLoading(false));
  }, [mes]);

  useEffect(() => { load(); }, [load]);

  // Solo los tipos con gastos cargados este mes (agrupados, ordenados por monto)
  const conGastos = useMemo(
    () => categorias.filter(c => c.entradas && c.entradas.length > 0).sort((a, b) => b.monto - a.monto),
    [categorias],
  );
  const totalMes = useMemo(() => conGastos.reduce((s, c) => s + c.monto, 0), [conGastos]);
  const fijosMes = useMemo(() => conGastos.filter(c => c.tipo === 'fijo').reduce((s, c) => s + c.monto, 0), [conGastos]);
  const variablesMes = useMemo(() => conGastos.filter(c => c.tipo !== 'fijo').reduce((s, c) => s + c.monto, 0), [conGastos]);
  const nombresTipos = useMemo(() => categorias.map(c => c.nombre), [categorias]);
  const categoriasOrden = useMemo(() => [...categorias].sort((a, b) => a.nombre.localeCompare(b.nombre)), [categorias]);

  async function clasificarCategoria(id: number, nuevoTipo: 'fijo' | 'variable') {
    setSavingClasif(id);
    // Optimista: reflejo el cambio al toque.
    setCategorias(prev => prev.map(c => (c.id === id ? { ...c, tipo: nuevoTipo } : c)));
    try {
      const res = await fetch('/api/finanzas', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoria_id: id, tipo: nuevoTipo }),
      });
      if (!res.ok) throw new Error('patch');
    } catch {
      toast.error('No se pudo actualizar');
      load();
    } finally {
      setSavingClasif(null);
    }
  }

  async function agregarGasto() {
    if (!tipo.trim()) { toast.error('Escribí el tipo de gasto (ej: Verdulería)'); return; }
    if (!monto || Number(monto) <= 0) { toast.error('Poné el monto'); return; }
    setBusy(true);
    try {
      const res = await fetch('/api/gastos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoria_nombre: tipo.trim(), clasificacion: clasif, monto: Number(monto), fecha, notas }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(d.error || 'No se pudo cargar el gasto'); return; }
      toast.success('Gasto cargado');
      const nuevoMes = fecha.substring(0, 7);
      setTipo(''); setMonto(''); setNotas('');
      if (nuevoMes !== mes) setMes(nuevoMes); else load();
    } finally { setBusy(false); }
  }

  async function borrarEntrada(id: number) {
    const res = await fetch('/api/gastos', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    if (res.ok) { toast.success('Gasto eliminado'); load(); } else { toast.error('No se pudo eliminar'); }
  }

  async function borrarCategoria() {
    if (!deleteCat) return;
    const res = await fetch('/api/gastos/categorias', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: deleteCat.id }) });
    if (res.ok) { toast.success('Tipo eliminado'); } else { toast.error('No se pudo eliminar'); }
    setDeleteCat(null);
    load();
  }

  function toggle(id: number) {
    setExpanded(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gastos</h1>
          <p className="text-sm text-gray-500">Cargá cada gasto con su fecha. Se agrupan por tipo.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowFoto(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-700 hover:bg-amber-100">
            <Sparkles size={16} /> Escanear ticket
          </button>
          <button onClick={() => setMes(prevMonth(mes))} className="rounded-lg p-2 hover:bg-gray-100"><ChevronLeft size={20} /></button>
          <span className="min-w-[150px] text-center text-lg font-semibold">{formatMes(mes)}</span>
          <button onClick={() => setMes(nextMonth(mes))} disabled={mes >= getCurrentMonth()}
            className="rounded-lg p-2 hover:bg-gray-100 disabled:opacity-30"><ChevronRight size={20} /></button>
        </div>
      </div>

      {/* Total del mes */}
      <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-red-100 p-2 text-red-600"><DollarSign size={20} /></div>
          <div>
            <p className="text-sm text-gray-500">Total de gastos · {formatMes(mes)}</p>
            <p className="text-2xl font-bold text-gray-900">{fmt(totalMes)}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <p className="text-[11px] font-medium text-slate-500">🏠 Fijos</p>
            <p className="text-sm font-bold text-slate-800">{fmt(fijosMes)}</p>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
            <p className="text-[11px] font-medium text-amber-600">🛒 Variables</p>
            <p className="text-sm font-bold text-amber-700">{fmt(variablesMes)}</p>
          </div>
        </div>
      </div>

      {/* Apartado: clasificar fijos y variables */}
      <div className="rounded-xl border border-gray-200 bg-white">
        <button onClick={() => setShowClasif(s => !s)} className="flex w-full items-center justify-between gap-3 p-4 text-left">
          <div>
            <p className="font-medium text-gray-900">Clasificar gastos fijos y variables</p>
            <p className="text-xs text-gray-500">Marcá cada tipo de gasto. Se usa para el margen de contribución y el punto de equilibrio en Finanzas.</p>
          </div>
          {showClasif ? <ChevronUp size={18} className="shrink-0 text-gray-400" /> : <ChevronDown size={18} className="shrink-0 text-gray-400" />}
        </button>
        {showClasif && (
          <div className="border-t border-gray-100 p-4">
            {categoriasOrden.length === 0 ? (
              <p className="text-sm text-gray-400">Todavía no hay tipos de gasto. Cargá uno arriba.</p>
            ) : (
              <div className="space-y-1.5">
                {categoriasOrden.map(c => (
                  <div key={c.id} className="flex items-center justify-between gap-2 border-b border-gray-50 py-1.5 last:border-0">
                    <span className="truncate text-sm text-gray-700">{c.emoji} {c.nombre}</span>
                    <div className="flex shrink-0 overflow-hidden rounded-md border border-gray-200">
                      <button onClick={() => clasificarCategoria(c.id, 'fijo')} disabled={savingClasif === c.id}
                        className={`px-3 py-1 text-xs font-medium ${c.tipo === 'fijo' ? 'bg-slate-700 text-white' : 'bg-white text-gray-500'}`}>Fijo</button>
                      <button onClick={() => clasificarCategoria(c.id, 'variable')} disabled={savingClasif === c.id}
                        className={`px-3 py-1 text-xs font-medium ${c.tipo !== 'fijo' ? 'bg-amber-500 text-white' : 'bg-white text-gray-500'}`}>Variable</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cargar gasto */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
        <h2 className="mb-3 text-sm font-semibold text-amber-800">Cargar gasto</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
          <div>
            <label className="text-xs text-gray-500">Tipo</label>
            <input
              id="input-tipo"
              list="tipos-gasto" value={tipo} onChange={e => setTipo(e.target.value)}
              placeholder="Ej: Verdulería, Carnicería, Luz..."
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
            <datalist id="tipos-gasto">
              {nombresTipos.map(n => <option key={n} value={n} />)}
            </datalist>
          </div>
          <div>
            <label className="text-xs text-gray-500">Monto</label>
            <input type="number" min="0" value={monto} onChange={e => setMonto(e.target.value)}
              placeholder="$" className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs text-gray-500">Fecha</label>
            <input type="date" value={fecha} onChange={e => setFecha(e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex items-end">
            <button onClick={agregarGasto} disabled={busy}
              className="inline-flex w-full items-center justify-center gap-1 rounded-md bg-amber-500 px-4 py-2 text-sm font-medium text-white hover:bg-amber-600 disabled:opacity-50">
              <Plus size={16} /> Agregar
            </button>
          </div>
        </div>
        <input value={notas} onChange={e => setNotas(e.target.value)} placeholder="Nota (opcional)"
          className="mt-3 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
        <div className="mt-3 flex items-center gap-2">
          <span className="text-xs text-gray-500">Clasificación:</span>
          <div className="flex overflow-hidden rounded-md border border-gray-300">
            <button type="button" onClick={() => setClasif('fijo')}
              className={`px-3 py-1.5 text-xs font-medium ${clasif === 'fijo' ? 'bg-slate-700 text-white' : 'bg-white text-gray-500'}`}>🏠 Fijo</button>
            <button type="button" onClick={() => setClasif('variable')}
              className={`px-3 py-1.5 text-xs font-medium ${clasif === 'variable' ? 'bg-amber-500 text-white' : 'bg-white text-gray-500'}`}>🛒 Variable</button>
          </div>
        </div>
        <p className="mt-2 text-xs text-amber-700">Si el tipo no existe, se crea solo. Si ya existe, se suma a ese grupo (y queda con esta clasificación).</p>
      </div>

      {/* Grupos */}
      {loading ? (
        <div className="flex h-40 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-b-2 border-amber-600" /></div>
      ) : conGastos.length === 0 ? (
        <EmptyState
          icon={<DollarSign size={40} />}
          title="Sin gastos este mes"
          description="Cargá tu primer gasto del mes con el formulario de arriba."
          actionLabel="Cargar un gasto"
          actionOnClick={() => document.querySelector<HTMLInputElement>('#input-tipo')?.focus()}
        />
      ) : (
        <div className="space-y-2">
          {conGastos.map(cat => {
            const open = expanded.has(cat.id);
            const pct = totalMes > 0 ? Math.round((cat.monto / totalMes) * 100) : 0;
            return (
              <div key={cat.id} className="rounded-xl border border-gray-200 bg-white">
                <button onClick={() => toggle(cat.id)} className="flex w-full items-center justify-between gap-3 p-4 text-left">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="text-lg">{cat.emoji}</span>
                    <span className="truncate font-medium text-gray-900">{cat.nombre}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${cat.tipo === 'fijo' ? 'bg-slate-100 text-slate-600' : 'bg-amber-100 text-amber-700'}`}>
                      {cat.tipo === 'fijo' ? '🏠 Fijo' : '🛒 Variable'}
                    </span>
                    <span className="hidden rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500 sm:inline">{cat.gastoCount} carga{cat.gastoCount === 1 ? '' : 's'}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="font-semibold text-gray-900">{fmt(cat.monto)}</span>
                      <span className="ml-2 text-xs text-gray-400">{pct}%</span>
                    </div>
                    {open ? <ChevronUp size={18} className="text-gray-400" /> : <ChevronDown size={18} className="text-gray-400" />}
                  </div>
                </button>
                {open && (
                  <div className="border-t border-gray-100 px-4 py-2">
                    <div className="flex items-center justify-between gap-2 border-b border-gray-100 py-2">
                      <span className="text-xs text-gray-500">Clasificación de este tipo:</span>
                      <div className="flex shrink-0 overflow-hidden rounded-md border border-gray-200">
                        <button onClick={() => clasificarCategoria(cat.id, 'fijo')} disabled={savingClasif === cat.id}
                          className={`px-3 py-1 text-xs font-medium ${cat.tipo === 'fijo' ? 'bg-slate-700 text-white' : 'bg-white text-gray-500'}`}>🏠 Fijo</button>
                        <button onClick={() => clasificarCategoria(cat.id, 'variable')} disabled={savingClasif === cat.id}
                          className={`px-3 py-1 text-xs font-medium ${cat.tipo !== 'fijo' ? 'bg-amber-500 text-white' : 'bg-white text-gray-500'}`}>🛒 Variable</button>
                      </div>
                    </div>
                    {cat.entradas.map(e => (
                      <div key={e.id} className="flex items-center justify-between gap-3 border-b border-gray-50 py-2 last:border-0">
                        <div className="min-w-0">
                          <span className="text-sm font-medium text-gray-700">{fechaCorta(e.fecha)}</span>
                          {e.notas && <span className="ml-2 text-xs text-gray-400">{e.notas}</span>}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-semibold text-gray-900">{fmt(e.monto)}</span>
                          <button onClick={() => borrarEntrada(e.id)} title="Eliminar este gasto"
                            className="rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                    <div className="flex justify-end pt-2">
                      <button onClick={() => setDeleteCat({ id: cat.id, nombre: cat.nombre })}
                        className="text-xs text-gray-400 hover:text-red-600">Eliminar el tipo "{cat.nombre}" y todas sus cargas</button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {deleteCat && (
        <ConfirmDialog
          title="Eliminar tipo de gasto"
          message={`¿Eliminar "${deleteCat.nombre}" y todas sus cargas? No se puede deshacer.`}
          confirmText="Eliminar"
          onConfirm={borrarCategoria}
          onCancel={() => setDeleteCat(null)}
        />
      )}

      {showFoto && (
        <GastoFotoModal
          onClose={() => setShowFoto(false)}
          onAdded={() => { const cur = getCurrentMonth(); if (mes !== cur) setMes(cur); else load(); }}
        />
      )}
    </div>
  );
}
