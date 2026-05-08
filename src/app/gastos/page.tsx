'use client';
import { useEffect, useState, useCallback } from 'react';
import { Save, Plus, Trash2, ChevronLeft, ChevronRight, TrendingUp, DollarSign, Calculator, Package } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ResponsiveTable } from '@/components/ResponsiveTable';
import { EmptyState } from '@/components/EmptyState';
import { NuevoGastoModal } from '@/components/NuevoGastoModal';
import { MercaderiaGastos } from '@/components/MercaderiaGastos';
import { MercaderiaDesgloceModal } from '@/components/MercaderiaDesgloceModal';

interface GastoCategoria {
  id: number;
  nombre: string;
  emoji: string;
  orden: number;
  gasto_id: number | null;
  monto: number;
  notas: string;
  hasMultiple?: boolean;
  gastoCount?: number;
}

interface Resumen {
  totalGastos: number;
  totalUnidadesMes: number;
  costoPorUnidad: number;
  historial: { mes: string; total: number }[];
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

function isMercaderiaCategoria(nombre: string): boolean {
  const normalized = nombre.toLowerCase();
  return normalized.includes('mercadería') || normalized.includes('mercaderia');
}

export default function GastosPage() {
  const [mes, setMes] = useState(getCurrentMonth());
  const [categorias, setCategorias] = useState<GastoCategoria[]>([]);
  const [totalMes, setTotalMes] = useState(0);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showAddCat, setShowAddCat] = useState(false);
  const [showAddGasto, setShowAddGasto] = useState(false);
  const [newCatNombre, setNewCatNombre] = useState('');
  const [newCatEmoji, setNewCatEmoji] = useState('📋');
  const [editedRows, setEditedRows] = useState<Set<number>>(new Set());
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; nombre: string } | null>(null);
  const [showMercaderiaModal, setShowMercaderiaModal] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [gastosRes, resumenRes] = await Promise.all([
        fetch(`/api/gastos?mes=${mes}`),
        fetch(`/api/gastos/resumen?mes=${mes}`),
      ]);
      if (gastosRes.ok) {
        const gastosData = await gastosRes.json();
        setCategorias(gastosData.categorias || []);
        setTotalMes(gastosData.totalMes || 0);
      }
      if (resumenRes.ok) {
        const resumenData = await resumenRes.json();
        if (resumenData && !resumenData.error) setResumen(resumenData);
      }
      setEditedRows(new Set());
    } catch { /* ignore */ }
  }, [mes]);

  useEffect(() => { loadData(); }, [loadData]);

  const updateMonto = (catId: number, value: string) => {
    setCategorias(prev => prev.map(c =>
      c.id === catId ? { ...c, monto: parseFloat(value) || 0 } : c
    ));
    setEditedRows(prev => new Set(prev).add(catId));
    setSaved(false);
  };

  const updateNotas = (catId: number, value: string) => {
    setCategorias(prev => prev.map(c =>
      c.id === catId ? { ...c, notas: value } : c
    ));
    setEditedRows(prev => new Set(prev).add(catId));
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const gastos = categorias
        .filter(c => editedRows.has(c.id))
        .filter(c => !isMercaderiaCategoria(c.nombre))
        .filter(c => !c.hasMultiple)
        .map(c => ({
          gasto_id: c.gasto_id,
          gasto_categoria_id: c.id,
          monto: c.monto,
          notas: c.notas,
        }));

      if (gastos.length === 0) {
        toast.info('No hay gastos generales para guardar');
        setEditedRows(new Set());
        setSaved(true);
        setSaving(false);
        return;
      }

      const res = await fetch('/api/gastos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mes, gastos }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || 'Error al guardar los gastos');
        setSaving(false);
        return;
      }

      setSaved(true);
      setEditedRows(new Set());
      loadData();
      toast.success('Gastos guardados');
    } catch {
      toast.error('Error al guardar los gastos');
    }
    setSaving(false);
  };

  const handleAddCategoria = async () => {
    if (!newCatNombre.trim()) return;
    try {
      await fetch('/api/gastos/categorias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: newCatNombre, emoji: newCatEmoji }),
      });
      setNewCatNombre('');
      setNewCatEmoji('📋');
      setShowAddCat(false);
      loadData();
      toast.success('Categoría creada');
    } catch {
      toast.error('Error al crear la categoría');
    }
  };

  const handleDeleteCategoria = async () => {
    if (!deleteConfirm) return;
    try {
      const res = await fetch('/api/gastos/categorias', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: deleteConfirm.id }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || 'Error al eliminar la categoría');
        return;
      }
      setDeleteConfirm(null);
      loadData();
      toast.success('Categoría eliminada');
    } catch (error) {
      toast.error('Error al eliminar la categoría');
    }
  };

  const copyPrevMonth = async () => {
    const prev = prevMonth(mes);
    const res = await fetch(`/api/gastos?mes=${prev}`);
    const data = await res.json();
    if (!data.categorias || data.categorias.every((c: GastoCategoria) => c.monto === 0)) {
      toast.warning('No hay datos del mes anterior para copiar');
      return;
    }
    setCategorias(prevCats => prevCats.map(cat => {
      const prevCat = data.categorias.find((c: GastoCategoria) => c.id === cat.id);
      return prevCat ? { ...cat, monto: prevCat.monto, notas: prevCat.notas } : cat;
    }));
    setEditedRows(new Set(categorias.map(c => c.id)));
    setSaved(false);
  };

  const nuevoTotal = categorias.reduce((sum, c) => sum + c.monto, 0);
  const maxGasto = Math.max(...(resumen?.historial || []).map(h => h.total), 1);

  return (
    <div className="space-y-6">
      {/* Delete confirmation dialog */}
      {deleteConfirm !== null && (
        <ConfirmDialog
          title="Eliminar Categoría"
          message={`¿Estás seguro de que quieres eliminar la categoría "${deleteConfirm.nombre}" y todos sus gastos? Esta acción no se puede deshacer.`}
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
          <h1 className="text-2xl font-bold text-gray-900">Gastos Mensuales</h1>
          <p className="text-gray-500 text-sm mt-1">Cargá los gastos de cada mes para calcular el costo real por producto</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAddGasto(true)}
            className="flex items-center gap-2 bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 text-sm font-medium"
          >
            <Plus size={16} /> Nuevo Gasto
          </button>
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

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <div className="flex items-center gap-3">
            <div className="bg-red-100 p-2 rounded-lg"><DollarSign className="text-red-600" size={20} /></div>
            <div>
              <p className="text-sm text-gray-500">Total del mes</p>
              <p className="text-xl font-bold text-gray-900">${nuevoTotal.toLocaleString('es-AR')}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 p-2 rounded-lg"><Calculator className="text-blue-600" size={20} /></div>
            <div>
              <p className="text-sm text-gray-500">Categorías cargadas</p>
              <p className="text-xl font-bold text-gray-900">
                {categorias.filter(c => c.monto > 0).length} / {categorias.length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <div className="flex items-center gap-3">
            <div className="bg-amber-100 p-2 rounded-lg"><Package className="text-amber-600" size={20} /></div>
            <div>
              <p className="text-sm text-gray-500">Unidades/mes estimadas</p>
              <p className="text-xl font-bold text-gray-900">{resumen?.totalUnidadesMes || 0}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-4">
          <div className="flex items-center gap-3">
            <div className="bg-green-100 p-2 rounded-lg"><TrendingUp className="text-green-600" size={20} /></div>
            <div>
              <p className="text-sm text-gray-500">Costo fijo/unidad</p>
              <p className="text-xl font-bold text-gray-900">
                ${resumen?.costoPorUnidad ? resumen.costoPorUnidad.toLocaleString('es-AR', { maximumFractionDigits: 0 }) : '—'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Expenses Table or Empty State */}
      {categorias.length === 0 ? (
        <EmptyState
          icon={<DollarSign size={48} />}
          title="Sin gastos registrados"
          description="Crea categorías de gastos para calcular el costo fijo por unidad"
          actionLabel="Agregar Categoría"
          actionOnClick={() => setShowAddCat(true)}
          tips={['Los gastos fijos se distribuyen entre todas tus unidades vendidas', 'Incluye alquiler, servicios, empleados, etc.', 'Copia datos del mes anterior para no empezar de cero']}
        />
      ) : (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <div className="p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-semibold text-gray-900">Gastos de {formatMes(mes)}</h2>
            <div className="flex gap-2 flex-wrap">
              <button onClick={copyPrevMonth}
                className="text-sm px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 transition">
                Copiar mes anterior
              </button>
              <button onClick={() => setShowAddCat(true)}
                className="text-sm px-3 py-1.5 bg-amber-100 hover:bg-amber-200 rounded-lg text-amber-800 flex items-center gap-1 transition">
                <Plus size={14} /> Categoría
              </button>
              <button onClick={handleSave} disabled={saving || editedRows.size === 0}
                className={`text-sm px-4 py-1.5 rounded-lg flex items-center gap-1 transition font-medium ${
                  saved ? 'bg-green-100 text-green-700' :
                  editedRows.size > 0 ? 'bg-amber-500 hover:bg-amber-600 text-white' :
                  'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}>
                <Save size={14} />
                {saving ? 'Guardando...' : saved ? 'Guardado ✓' : 'Guardar'}
              </button>
            </div>
          </div>

          {/* Info: Nuevo Gasto */}
          <div className="px-4 pt-3 pb-3 bg-blue-50 border-b">
            <p className="text-sm text-blue-700">
              💡 Para cargar gastos individuales por tipo (Carnicería, Verdulería, etc), haz clic en <strong>"Nuevo Gasto"</strong> arriba
            </p>
          </div>

          {/* Add Category Modal */}
          {showAddCat && (
            <div className="p-4 bg-amber-50 border-b flex flex-col sm:flex-row gap-3 items-end">
              <div className="flex-1">
                <label className="text-sm text-gray-600 mb-1 block">Nombre</label>
                <input value={newCatNombre} onChange={e => setNewCatNombre(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Ej: Contador" />
              </div>
              <div className="w-20">
                <label className="text-sm text-gray-600 mb-1 block">Emoji</label>
                <input value={newCatEmoji} onChange={e => setNewCatEmoji(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm text-center" />
              </div>
              <div className="flex gap-2">
                <button onClick={handleAddCategoria}
                  className="px-4 py-2 bg-amber-500 text-white rounded-lg text-sm hover:bg-amber-600">Agregar</button>
                <button onClick={() => setShowAddCat(false)}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-300">Cancelar</button>
              </div>
            </div>
          )}

          <ResponsiveTable>
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 text-left text-sm text-gray-500">
                  <th className="px-4 py-3 font-medium whitespace-nowrap">Categoría</th>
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
                  const isMercaderia = isMercaderiaCategoria(cat.nombre);
                  const hasMultipleGastos = cat.hasMultiple || false;
                  return (
                    <tr
                      key={`cat-${cat.id}`}
                      className={`border-t hover:bg-gray-50 ${isEdited ? 'bg-amber-50' : ''} ${isMercaderia ? 'cursor-pointer hover:bg-orange-50' : ''} ${hasMultipleGastos && !isMercaderia ? 'bg-blue-50' : ''}`}
                      onClick={() => isMercaderia && setShowMercaderiaModal(true)}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-lg mr-1">{cat.emoji}</span>
                          <span className="font-medium text-gray-900">{cat.nombre}</span>
                          {hasMultipleGastos && (
                            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                              {cat.gastoCount} entradas
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {isMercaderia || hasMultipleGastos ? (
                          <div className="px-3 py-1.5 text-sm text-right font-semibold text-gray-700">
                            ${cat.monto.toLocaleString('es-AR')}
                          </div>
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
                        {isMercaderia ? (
                          <span className="text-sm text-orange-600 font-medium">Ver desglose →</span>
                        ) : hasMultipleGastos ? (
                          <span className="text-sm text-blue-600 font-medium">Ver desglose →</span>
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
                              <div className="bg-amber-500 h-2 rounded-full transition-all" style={{ width: `${Math.min(pct, 100)}%` }} />
                            </div>
                            <span className="text-xs text-gray-500 w-10 text-right">{pct.toFixed(0)}%</span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => setDeleteConfirm({ id: cat.id, nombre: cat.nombre })}
                          className="text-gray-300 hover:text-red-500 transition" title="Eliminar categoría">
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 bg-gray-50 font-semibold">
                  <td className="px-4 py-3 text-gray-900">TOTAL</td>
                  <td className="px-4 py-3 text-right text-gray-900 pr-6">${nuevoTotal.toLocaleString('es-AR')}</td>
                  <td className="px-4 py-3"></td>
                  <td className="px-4 py-3 text-center text-sm text-gray-500">100%</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </ResponsiveTable>
        </div>
      )}

      {/* Sección Mercadería con gastos variables */}
      {categorias.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">📦 Mercadería</h2>
          <p className="mb-4 text-sm text-gray-500">
            Acá registrás dinero gastado en mercadería. Esto no modifica cantidades de stock.
          </p>
          <MercaderiaGastos
            mes={mes}
            mercaderiaId={categorias.find(c => isMercaderiaCategoria(c.nombre))?.id || 0}
            onGastoAdded={loadData}
          />
        </div>
      )}

      {/* History Chart */}
      {resumen && resumen.historial.length > 1 && (
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="font-semibold text-gray-900 mb-4">Evolución de gastos mensuales</h2>
          <div className="flex items-end gap-3 h-48">
            {resumen.historial.map(h => (
              <div key={h.mes} className="flex-1 flex flex-col items-center gap-2">
                <span className="text-xs font-medium text-gray-700">${(h.total / 1000).toFixed(0)}k</span>
                <div className="w-full bg-amber-100 rounded-t-lg relative" style={{ height: `${(h.total / maxGasto) * 100}%`, minHeight: '4px' }}>
                  <div className="absolute inset-0 bg-amber-400 rounded-t-lg opacity-80" />
                </div>
                <span className="text-xs text-gray-500">{formatMes(h.mes).split(' ')[0].substring(0, 3)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Info Box */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-800">
        <p className="font-semibold mb-1">¿Cómo se calcula el costo fijo por unidad?</p>
        <p>Total gastos del mes ÷ Total unidades vendidas en el mes (unidades/día × 30 días).</p>
        <p className="mt-1">Este costo se suma automáticamente al costo de cada receta en la sección de <strong>Recetas</strong> y <strong>Resumen</strong>.</p>
        <p className="mt-1">Tip: Cargá las <strong>unidades vendidas por día</strong> en cada receta para que el cálculo sea preciso.</p>
      </div>

      {/* Mercadería Desglose Modal */}
      {showMercaderiaModal && (
        <MercaderiaDesgloceModal
          mes={mes}
          mercaderiaId={categorias.find(c => isMercaderiaCategoria(c.nombre))?.id || 0}
          onClose={() => setShowMercaderiaModal(false)}
          onGastoAdded={loadData}
        />
      )}

      {/* Nuevo Gasto Modal */}
      {showAddGasto && (
        <NuevoGastoModal
          mes={mes}
          categorias={categorias}
          onGastoAdded={loadData}
          onClose={() => setShowAddGasto(false)}
        />
      )}
    </div>
  );
}
