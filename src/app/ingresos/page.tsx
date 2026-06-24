'use client';
import { useEffect, useState, useCallback } from 'react';
import { Save, Plus, Trash2, ChevronLeft, ChevronRight, TrendingUp, DollarSign, ArrowUpDown, Store } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ResponsiveTable } from '@/components/ResponsiveTable';
import { EmptyState } from '@/components/EmptyState';

interface IngresoCategoria {
  id: number;
  nombre: string;
  emoji: string;
  orden: number;
  ingreso_id: number | null;
  monto: number;
  notas: string;
}

interface Comparacion {
  mes: string;
  ingresos: number;
  gastos: number;
  resultado: number;
}

const MESES_NOMBRE: Record<string, string> = {
  '01': 'Enero', '02': 'Febrero', '03': 'Marzo', '04': 'Abril',
  '05': 'Mayo', '06': 'Junio', '07': 'Julio', '08': 'Agosto',
  '09': 'Septiembre', '10': 'Octubre', '11': 'Noviembre', '12': 'Diciembre',
};

function formatMes(mes: string): string {
  const [year, month] = mes.split('-');
  return `${MESES_NOMBRE[month] || month} ${year}`;
}

function formatMesCorto(mes: string): string {
  const [, month] = mes.split('-');
  return (MESES_NOMBRE[month] || month).substring(0, 3);
}

function getCurrentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function prevMonth(mes: string): string {
  const [y, m] = mes.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function nextMonth(mes: string): string {
  const [y, m] = mes.split('-').map(Number);
  const d = new Date(y, m, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function fmt(n: number) { return '$' + n.toLocaleString('es-AR', { maximumFractionDigits: 0 }); }

// Canales que ya se alimentan automáticamente desde Ventas (ver lib/sales-income.ts).
// Se muestran de solo lectura para evitar doble conteo.
const CANALES_AUTO = ['Ventas en Local', 'Ventas Online'];
const esCanalAuto = (nombre: string) => CANALES_AUTO.includes(nombre);

export default function IngresosPage() {
  const [mes, setMes] = useState(getCurrentMonth());
  const [categorias, setCategorias] = useState<IngresoCategoria[]>([]);
  const [totalMes, setTotalMes] = useState(0);
  const [comparacion, setComparacion] = useState<Comparacion[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showAddCat, setShowAddCat] = useState(false);
  const [newCatNombre, setNewCatNombre] = useState('');
  const [newCatEmoji, setNewCatEmoji] = useState('📋');
  const [editedRows, setEditedRows] = useState<Set<number>>(new Set());
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; nombre: string } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch(`/api/ingresos?mes=${mes}`);
      if (res.ok) {
        const data = await res.json();
        setCategorias(data.categorias || []);
        setTotalMes(data.totalMes || 0);
        setComparacion(data.comparacion || []);
      }
      setEditedRows(new Set());
    } catch { /* ignore */ }
  }, [mes]);

  useEffect(() => { loadData(); }, [loadData]);

  const updateMonto = (catId: number, value: string) => {
    const cat = categorias.find(c => c.id === catId);
    if (cat && esCanalAuto(cat.nombre)) return; // canal automático: no editable
    setCategorias(prev => prev.map(c =>
      c.id === catId ? { ...c, monto: parseFloat(value) || 0 } : c
    ));
    setEditedRows(prev => new Set(prev).add(catId));
    setSaved(false);
  };

  const updateNotas = (catId: number, value: string) => {
    const cat = categorias.find(c => c.id === catId);
    if (cat && esCanalAuto(cat.nombre)) return;
    setCategorias(prev => prev.map(c =>
      c.id === catId ? { ...c, notas: value } : c
    ));
    setEditedRows(prev => new Set(prev).add(catId));
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Excluir los canales automáticos: nunca se sobrescriben a mano (los maneja Ventas).
      const ingresos = categorias
        .filter(c => !esCanalAuto(c.nombre))
        .map(c => ({
          ingreso_id: c.ingreso_id,
          ingreso_categoria_id: c.id,
          monto: c.monto,
          notas: c.notas,
        }));
      await fetch('/api/ingresos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mes, ingresos }),
      });
      setSaved(true);
      setEditedRows(new Set());
      loadData();
      toast.success('Ingresos guardados');
    } catch {
      toast.error('Error al guardar los ingresos');
    }
    setSaving(false);
  };

  const handleAddCategoria = async () => {
    if (!newCatNombre.trim()) return;
    try {
      await fetch('/api/ingresos/categorias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: newCatNombre, emoji: newCatEmoji }),
      });
      setNewCatNombre('');
      setNewCatEmoji('📋');
      setShowAddCat(false);
      loadData();
      toast.success('Canal creado');
    } catch {
      toast.error('Error al crear el canal');
    }
  };

  const handleDeleteCategoria = async () => {
    if (!deleteConfirm) return;
    try {
      const res = await fetch('/api/ingresos/categorias', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: deleteConfirm.id }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || 'Error al eliminar el canal');
        return;
      }
      setDeleteConfirm(null);
      loadData();
      toast.success('Canal eliminado');
    } catch (error) {
      toast.error('Error al eliminar el canal');
    }
  };

  const copyPrevMonth = async () => {
    const prev = prevMonth(mes);
    const res = await fetch(`/api/ingresos?mes=${prev}`);
    const data = await res.json();
    if (!data.categorias || data.categorias.every((c: IngresoCategoria) => c.monto === 0)) {
      toast.warning('No hay datos del mes anterior para copiar');
      return;
    }
    setCategorias(prevCats => prevCats.map(cat => {
      if (esCanalAuto(cat.nombre)) return cat; // no copiar canales automáticos
      const prevCat = data.categorias.find((c: IngresoCategoria) => c.id === cat.id);
      return prevCat ? { ...cat, monto: prevCat.monto, notas: prevCat.notas } : cat;
    }));
    setEditedRows(new Set(categorias.filter(c => !esCanalAuto(c.nombre)).map(c => c.id)));
    setSaved(false);
  };

  const nuevoTotal = categorias.reduce((sum, c) => sum + c.monto, 0);

  // Current month comparison
  const currentComp = comparacion.find(c => c.mes === mes);
  const gastosDelMes = currentComp?.gastos || 0;
  const resultadoMes = nuevoTotal - gastosDelMes;

  // Chart max value
  const maxVal = Math.max(...comparacion.flatMap(c => [c.ingresos, c.gastos]), 1);

  return (
    <div className="space-y-6">
      {/* Delete confirmation dialog */}
      {deleteConfirm !== null && (
        <ConfirmDialog
          title="Eliminar Canal"
          message={`¿Estás seguro de que quieres eliminar el canal "${deleteConfirm.nombre}" y todos sus ingresos? Esta acción no se puede deshacer.`}
          confirmText="Eliminar"
          cancelText="Cancelar"
          isDangerous={true}
          onConfirm={handleDeleteCategoria}
          onCancel={() => setDeleteConfirm(null)}
        />
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ingresos</h1>
          <p className="text-gray-500 text-sm mt-1">Cargá acá los ingresos de delivery y otros canales que no pasan por el mostrador.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setMes(prevMonth(mes))} className="p-2 hover:bg-gray-100 rounded-lg">
            <ChevronLeft size={20} />
          </button>
          <span className="text-lg font-semibold min-w-[160px] text-center">{formatMes(mes)}</span>
          <button onClick={() => setMes(nextMonth(mes))} className="p-2 hover:bg-gray-100 rounded-lg"
            disabled={mes >= getCurrentMonth()}>
            <ChevronRight size={20} className={mes >= getCurrentMonth() ? 'text-gray-300' : ''} />
          </button>
        </div>
      </div>

      {/* Aviso para evitar doble conteo con las ventas de mostrador */}
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        💡 Las ventas de mostrador ya se suman solas desde <strong>Ventas</strong>. Acá cargá únicamente
        delivery (PedidosYa, Rappi) u otros ingresos, para no contar dos veces lo mismo.
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <div className="flex items-center gap-3">
            <div className="bg-green-100 p-2 rounded-lg"><DollarSign className="text-green-600" size={20} /></div>
            <div>
              <p className="text-sm text-gray-500">Ingresos del mes</p>
              <p className="text-xl font-bold text-green-700">{fmt(nuevoTotal)}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <div className="flex items-center gap-3">
            <div className="bg-red-100 p-2 rounded-lg"><TrendingUp className="text-red-600" size={20} /></div>
            <div>
              <p className="text-sm text-gray-500">Gastos del mes</p>
              <p className="text-xl font-bold text-red-600">{fmt(gastosDelMes)}</p>
            </div>
          </div>
        </div>
        <div className={`rounded-xl shadow-sm border p-4 ${resultadoMes >= 0 ? 'bg-green-50' : 'bg-red-50'}`}>
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${resultadoMes >= 0 ? 'bg-green-100' : 'bg-red-100'}`}>
              <ArrowUpDown className={resultadoMes >= 0 ? 'text-green-600' : 'text-red-600'} size={20} />
            </div>
            <div>
              <p className="text-sm text-gray-500">Resultado del mes</p>
              <p className={`text-xl font-bold ${resultadoMes >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                {fmt(resultadoMes)}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 p-2 rounded-lg"><Store className="text-blue-600" size={20} /></div>
            <div>
              <p className="text-sm text-gray-500">Canales activos</p>
              <p className="text-xl font-bold text-gray-900">
                {categorias.filter(c => c.monto > 0).length} / {categorias.length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Income Table or Empty State */}
      {categorias.length === 0 ? (
        <EmptyState
          icon={<TrendingUp size={48} />}
          title="Sin canales de ingreso"
          description="Registra tus canales de venta para trackear ingresos por mes"
          actionLabel="Agregar Canal"
          actionOnClick={() => setShowAddCat(true)}
          tips={['Crea canales para cada forma de venta (mostrador, reparto, etc.)', 'Registra ingresos mensuales para mejorar la proyección', 'Compara ingresos vs gastos para ver tu resultado']}
        />
      ) : (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <div className="p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-semibold text-gray-900">Ingresos de {formatMes(mes)}</h2>
            <div className="flex gap-2 flex-wrap">
              <button onClick={copyPrevMonth}
                className="text-sm px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 transition">
                Copiar mes anterior
              </button>
              <button onClick={() => setShowAddCat(true)}
                className="text-sm px-3 py-1.5 bg-green-100 hover:bg-green-200 rounded-lg text-green-800 flex items-center gap-1 transition">
                <Plus size={14} /> Canal
              </button>
              <button onClick={handleSave} disabled={saving || editedRows.size === 0}
                className={`text-sm px-4 py-1.5 rounded-lg flex items-center gap-1 transition font-medium ${
                  saved ? 'bg-green-100 text-green-700' :
                  editedRows.size > 0 ? 'bg-green-600 hover:bg-green-700 text-white' :
                  'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}>
                <Save size={14} />
                {saving ? 'Guardando...' : saved ? 'Guardado ✓' : 'Guardar'}
              </button>
            </div>
          </div>

          {showAddCat && (
            <div className="p-4 bg-green-50 border-b flex flex-col sm:flex-row gap-3 items-end">
              <div className="flex-1">
                <label className="text-sm text-gray-600 mb-1 block">Nombre del canal</label>
                <input value={newCatNombre} onChange={e => setNewCatNombre(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Ej: iFood, Uber Eats" />
              </div>
              <div className="w-20">
                <label className="text-sm text-gray-600 mb-1 block">Emoji</label>
                <input value={newCatEmoji} onChange={e => setNewCatEmoji(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm text-center" />
              </div>
              <div className="flex gap-2">
                <button onClick={handleAddCategoria}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700">Agregar</button>
                <button onClick={() => setShowAddCat(false)}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-300">Cancelar</button>
              </div>
            </div>
          )}

          <ResponsiveTable>
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 text-left text-sm text-gray-500">
                  <th className="px-4 py-3 font-medium whitespace-nowrap">Canal de venta</th>
                  <th className="px-4 py-3 font-medium w-44 whitespace-nowrap">Monto ($)</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap">Notas</th>
                  <th className="px-4 py-3 font-medium w-16 whitespace-nowrap">% del total</th>
                  <th className="px-4 py-3 font-medium w-10"></th>
                </tr>
              </thead>
              <tbody>
                {categorias.map(cat => {
                  const pct = nuevoTotal > 0 ? (cat.monto / nuevoTotal * 100) : 0;
                  const isEdited = editedRows.has(cat.id);
                  const auto = esCanalAuto(cat.nombre);
                  return (
                    <tr key={cat.id} className={`border-t hover:bg-gray-50 ${isEdited ? 'bg-green-50' : ''} ${auto ? 'bg-slate-50' : ''}`}>
                      <td className="px-4 py-3">
                        <span className="text-lg mr-2">{cat.emoji}</span>
                        <span className="font-medium text-gray-900">{cat.nombre}</span>
                        {auto && (
                          <span className="ml-2 inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-medium text-blue-700">
                            🔄 Automático desde Ventas
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {auto ? (
                          <div className="text-right text-sm font-semibold text-gray-700 pr-2">{fmt(cat.monto)}</div>
                        ) : (
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                            <input
                              type="number"
                              value={cat.monto || ''}
                              onChange={e => updateMonto(cat.id, e.target.value)}
                              className="w-full border rounded-lg pl-7 pr-3 py-1.5 text-sm text-right"
                              placeholder="0"
                            />
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {auto ? (
                          <span className="text-xs text-gray-400">Se calcula solo con tus ventas cargadas.</span>
                        ) : (
                          <input
                            type="text"
                            value={cat.notas}
                            onChange={e => updateNotas(cat.id, e.target.value)}
                            className="w-full border rounded-lg px-3 py-1.5 text-sm text-gray-600"
                            placeholder="Notas opcionales..."
                          />
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {cat.monto > 0 && (
                          <div className="flex items-center gap-2">
                            <div className="flex-1 bg-gray-200 rounded-full h-2 min-w-[40px]">
                              <div className="bg-green-500 h-2 rounded-full transition-all" style={{ width: `${Math.min(pct, 100)}%` }} />
                            </div>
                            <span className="text-xs text-gray-500 w-10 text-right">{pct.toFixed(0)}%</span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {!auto && (
                          <button onClick={() => setDeleteConfirm({ id: cat.id, nombre: cat.nombre })}
                            className="text-gray-300 hover:text-red-500 transition" title="Eliminar canal">
                            <Trash2 size={16} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 bg-gray-50 font-semibold">
                  <td className="px-4 py-3 text-gray-900">TOTAL INGRESOS</td>
                  <td className="px-4 py-3 text-right text-green-700 pr-6">{fmt(nuevoTotal)}</td>
                  <td className="px-4 py-3"></td>
                  <td className="px-4 py-3 text-center text-sm text-gray-500">100%</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </ResponsiveTable>

        </div>
      )}

      {/* Comparison Chart */}
      {comparacion.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="font-semibold text-gray-900 mb-1">Ingresos vs Gastos</h2>
          <p className="text-sm text-gray-500 mb-4">Comparación de los últimos meses</p>

          <div className="flex items-end gap-4 h-56">
            {comparacion.map(c => (
              <div key={c.mes} className="flex-1 flex flex-col items-center gap-1">
                {/* Result label */}
                <span className={`text-xs font-bold ${c.resultado >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {c.resultado >= 0 ? '+' : ''}{(c.resultado / 1000).toFixed(0)}k
                </span>
                {/* Bars container */}
                <div className="w-full flex gap-1 items-end h-44">
                  {/* Ingresos bar */}
                  <div className="flex-1 flex flex-col items-center">
                    <span className="text-xs text-green-600 mb-1">{(c.ingresos / 1000).toFixed(0)}k</span>
                    <div
                      className="w-full bg-green-400 rounded-t-md transition-all"
                      style={{ height: `${maxVal > 0 ? (c.ingresos / maxVal) * 100 : 0}%`, minHeight: c.ingresos > 0 ? '4px' : '0' }}
                    />
                  </div>
                  {/* Gastos bar */}
                  <div className="flex-1 flex flex-col items-center">
                    <span className="text-xs text-red-500 mb-1">{(c.gastos / 1000).toFixed(0)}k</span>
                    <div
                      className="w-full bg-red-400 rounded-t-md transition-all"
                      style={{ height: `${maxVal > 0 ? (c.gastos / maxVal) * 100 : 0}%`, minHeight: c.gastos > 0 ? '4px' : '0' }}
                    />
                  </div>
                </div>
                <span className="text-xs text-gray-500 mt-1">{formatMesCorto(c.mes)}</span>
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="flex justify-center gap-6 mt-4 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-green-400 rounded" />
              <span className="text-gray-600">Ingresos</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-red-400 rounded" />
              <span className="text-gray-600">Gastos</span>
            </div>
          </div>
        </div>
      )}

      {/* Summary table if multiple months */}
      {comparacion.length > 1 && (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <div className="p-4 border-b">
            <h2 className="font-semibold text-gray-900">Resumen mensual</h2>
          </div>
          <ResponsiveTable>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b text-gray-500">
                  <th className="px-4 py-3 text-left font-medium whitespace-nowrap">Mes</th>
                  <th className="px-4 py-3 text-right font-medium text-green-600 whitespace-nowrap">Ingresos</th>
                  <th className="px-4 py-3 text-right font-medium text-red-500 whitespace-nowrap">Gastos</th>
                  <th className="px-4 py-3 text-right font-medium whitespace-nowrap">Resultado</th>
                  <th className="px-4 py-3 text-right font-medium whitespace-nowrap">Margen</th>
                </tr>
              </thead>
              <tbody>
                {comparacion.map(c => {
                  const margen = c.ingresos > 0 ? (c.resultado / c.ingresos * 100) : 0;
                  return (
                    <tr key={c.mes} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium">{formatMes(c.mes)}</td>
                      <td className="px-4 py-3 text-right text-green-600">{fmt(c.ingresos)}</td>
                      <td className="px-4 py-3 text-right text-red-500">{fmt(c.gastos)}</td>
                      <td className={`px-4 py-3 text-right font-semibold ${c.resultado >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                        {fmt(c.resultado)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {c.ingresos > 0 && (
                          <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${margen >= 20 ? 'bg-green-100 text-green-700' : margen >= 0 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>
                            {margen.toFixed(1)}%
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ResponsiveTable>
        </div>
      )}
    </div>
  );
}
