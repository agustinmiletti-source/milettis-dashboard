'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend,
} from 'recharts';
import {
  ChevronLeft, ChevronRight, Plus, X, TrendingUp, TrendingDown,
  AlertTriangle, Target, Wallet, PiggyBank, Loader2,
} from 'lucide-react';
import { toast } from 'sonner';

const MESES: Record<string, string> = {
  '01': 'Enero', '02': 'Febrero', '03': 'Marzo', '04': 'Abril', '05': 'Mayo', '06': 'Junio',
  '07': 'Julio', '08': 'Agosto', '09': 'Septiembre', '10': 'Octubre', '11': 'Noviembre', '12': 'Diciembre',
};
const MEDIOS = ['Efectivo', 'Transferencia', 'QR', 'Tarjeta de Debito', 'Tarjeta de Credito', 'Cheque'];
const PIE_COLORS = ['#f97316', '#ef4444', '#eab308', '#8b5cf6', '#06b6d4', '#ec4899', '#10b981', '#64748b'];

function currentMonth() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
}
function hoy() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}
function shiftMonth(mes: string, delta: number) {
  const [y, m] = mes.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function labelMes(mes: string) {
  const [y, m] = mes.split('-');
  return `${MESES[m] || m} ${y}`;
}
function cortoMes(mes: string) {
  const [y, m] = mes.split('-');
  return `${m}/${y.slice(2)}`;
}
function fmt(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(Math.round(n || 0));
}
function pct(n: number) {
  return `${(n || 0).toFixed(1)}%`;
}

interface MesRow {
  mes: string;
  ingresos: number;
  gastos: number;
  gastosFijos: number;
  gastosVariables: number;
  resultado: number;
  margen: number;
  margenContribucion: number;
  margenContribucionPct: number;
  puntoEquilibrio: number;
  sobrePuntoEquilibrio: number;
  estado: string;
}
interface Totales {
  ingresos: number; gastos: number; resultado: number; margen: number;
  fijos: number; variables: number; margenContribucion: number;
  margenContribucionPct: number; puntoEquilibrio: number;
  sobrePuntoEquilibrio: number; estado: string;
}
interface CatGasto { nombre: string; emoji: string; total: number; tipo: string; }
interface Categoria { id: number; nombre: string; emoji: string; tipo: string; }
interface FinanzasData {
  totales: Totales;
  meses: MesRow[];
  allMeses: MesRow[];
  topGastos: CatGasto[];
  categorias: Categoria[];
}

export default function FinanzasPage() {
  const [mes, setMes] = useState(currentMonth());
  const [data, setData] = useState<FinanzasData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCargar, setShowCargar] = useState(false);
  const [showClasificar, setShowClasificar] = useState(false);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/finanzas?periodo=mes&mes=${mes}`);
      if (!res.ok) throw new Error('fetch');
      setData(await res.json());
    } catch {
      toast.error('No se pudieron cargar las finanzas');
    } finally {
      setLoading(false);
    }
  }, [mes]);

  useEffect(() => { cargar(); }, [cargar]);

  const t = data?.totales;
  const evol = useMemo(() => (data?.allMeses || []).filter(m => m.ingresos > 0 || m.gastos > 0).slice(-12), [data]);
  const pctGastos = t && t.ingresos > 0 ? (t.gastos / t.ingresos) * 100 : 0;

  const alertas = useMemo(() => {
    if (!t) return [] as { tono: 'rojo' | 'ambar'; texto: string }[];
    const a: { tono: 'rojo' | 'ambar'; texto: string }[] = [];
    if (t.resultado < 0) {
      a.push({ tono: 'rojo', texto: `Resultado negativo: gastaste ${fmt(Math.abs(t.resultado))} más de lo que facturaste este mes.` });
    }
    if (t.puntoEquilibrio > 0 && t.ingresos < t.puntoEquilibrio) {
      a.push({ tono: 'rojo', texto: `Estás por debajo del punto de equilibrio. Te faltan ${fmt(t.puntoEquilibrio - t.ingresos)} de facturación para no perder.` });
    }
    if (t.ingresos > 0 && t.variables / t.ingresos > 0.5) {
      a.push({ tono: 'ambar', texto: `Tus costos variables se llevan ${pct((t.variables / t.ingresos) * 100)} de la facturación. Revisá materia prima y packaging.` });
    }
    if (t.gastos > 0 && t.fijos === 0) {
      a.push({ tono: 'ambar', texto: 'No tenés categorías marcadas como fijas. Clasificá tus categorías para calcular bien el punto de equilibrio.' });
    }
    return a;
  }, [t]);

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <PiggyBank className="w-7 h-7 text-orange-500" /> Administrador de Finanzas
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">Control de gestión mes a mes</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-white rounded-lg border border-slate-200 px-1">
            <button onClick={() => setMes(shiftMonth(mes, -1))} className="p-2 text-slate-500 hover:text-slate-900">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-medium text-slate-800 w-32 text-center">{labelMes(mes)}</span>
            <button onClick={() => setMes(shiftMonth(mes, 1))} className="p-2 text-slate-500 hover:text-slate-900">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <button onClick={() => setShowCargar(true)}
            className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 text-white text-sm font-medium px-3 py-2 rounded-lg shrink-0">
            <Plus className="w-4 h-4" /> Cargar gasto
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : !t ? (
        <p className="text-center text-slate-500 py-24">Sin datos para este mes.</p>
      ) : (
        <div className="space-y-5">
          {/* Estado */}
          <div className={`rounded-xl border p-4 flex items-center gap-3 ${t.resultado >= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
            <div className="text-2xl">{t.resultado >= 0 ? '🟢' : '🔴'}</div>
            <div>
              <div className={`font-semibold ${t.resultado >= 0 ? 'text-emerald-800' : 'text-red-800'}`}>
                {t.resultado >= 0 ? 'Rentable' : 'Debajo del equilibrio'}
              </div>
              <div className="text-sm text-slate-600">
                {t.resultado >= 0
                  ? `Este mes ganaste ${fmt(t.resultado)} (${pct(t.margen)} de margen neto).`
                  : `Este mes perdiste ${fmt(Math.abs(t.resultado))}.`}
              </div>
            </div>
          </div>

          {/* Alertas */}
          {alertas.length > 0 && (
            <div className="space-y-2">
              {alertas.map((a, i) => (
                <div key={i} className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${a.tono === 'rojo' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{a.texto}</span>
                </div>
              ))}
            </div>
          )}

          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Facturación" valor={fmt(t.ingresos)} icon={<TrendingUp className="w-4 h-4 text-emerald-500" />} />
            <Kpi label="Gastos totales" valor={fmt(t.gastos)} sub={`${pct(pctGastos)} de la facturación`} icon={<Wallet className="w-4 h-4 text-red-500" />} />
            <Kpi label="Ganancia del mes" valor={fmt(t.resultado)} sub={`Margen neto ${pct(t.margen)}`}
              tono={t.resultado >= 0 ? 'verde' : 'rojo'}
              icon={t.resultado >= 0 ? <TrendingUp className="w-4 h-4 text-emerald-500" /> : <TrendingDown className="w-4 h-4 text-red-500" />} />
            <Kpi label="Margen de contribución" valor={pct(t.margenContribucionPct)} sub={fmt(t.margenContribucion)} icon={<PiggyBank className="w-4 h-4 text-orange-500" />} />
            <Kpi label="Gastos fijos" valor={fmt(t.fijos)} icon={<Wallet className="w-4 h-4 text-slate-400" />} />
            <Kpi label="Gastos variables" valor={fmt(t.variables)} icon={<Wallet className="w-4 h-4 text-slate-400" />} />
            <Kpi label="Punto de equilibrio" valor={fmt(t.puntoEquilibrio)} sub="Facturación mínima para no perder" icon={<Target className="w-4 h-4 text-indigo-500" />} />
            <Kpi label={t.sobrePuntoEquilibrio >= 0 ? 'Por encima del PE' : 'Debajo del PE'}
              valor={fmt(Math.abs(t.sobrePuntoEquilibrio))}
              tono={t.sobrePuntoEquilibrio >= 0 ? 'verde' : 'rojo'}
              icon={t.sobrePuntoEquilibrio >= 0 ? <TrendingUp className="w-4 h-4 text-emerald-500" /> : <TrendingDown className="w-4 h-4 text-red-500" />} />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card titulo="Facturación y ganancia (mes a mes)">
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={evol} margin={{ left: -10, right: 8, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="mes" tickFormatter={cortoMes} fontSize={11} />
                  <YAxis tickFormatter={(v) => `${Math.round(v / 1000)}k`} fontSize={11} />
                  <Tooltip formatter={(v: number) => fmt(v)} labelFormatter={labelMes} />
                  <Legend />
                  <Line type="monotone" dataKey="ingresos" name="Facturación" stroke="#10b981" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="resultado" name="Ganancia" stroke="#f97316" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </Card>

            <Card titulo="Gastos fijos vs variables (mes a mes)">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={evol} margin={{ left: -10, right: 8, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="mes" tickFormatter={cortoMes} fontSize={11} />
                  <YAxis tickFormatter={(v) => `${Math.round(v / 1000)}k`} fontSize={11} />
                  <Tooltip formatter={(v: number) => fmt(v)} labelFormatter={labelMes} />
                  <Legend />
                  <Bar dataKey="gastosFijos" name="Fijos" stackId="g" fill="#64748b" />
                  <Bar dataKey="gastosVariables" name="Variables" stackId="g" fill="#f97316" />
                </BarChart>
              </ResponsiveContainer>
            </Card>

            <Card titulo="Gastos por categoría (este mes)">
              {(data?.topGastos || []).length === 0 ? (
                <p className="text-sm text-slate-400 py-16 text-center">Sin gastos cargados este mes.</p>
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie data={data?.topGastos || []} dataKey="total" nameKey="nombre" cx="50%" cy="50%" outerRadius={90}
                      label={(e: any) => e.nombre}>
                      {(data?.topGastos || []).map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => fmt(v)} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </Card>

            <Card titulo="Punto de equilibrio vs facturación (este mes)">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={[
                  { nombre: 'Punto de equilibrio', valor: Math.round(t.puntoEquilibrio) },
                  { nombre: 'Facturación real', valor: Math.round(t.ingresos) },
                ]} margin={{ left: -10, right: 8, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="nombre" fontSize={11} />
                  <YAxis tickFormatter={(v) => `${Math.round(v / 1000)}k`} fontSize={11} />
                  <Tooltip formatter={(v: number) => fmt(v)} />
                  <Bar dataKey="valor" radius={[6, 6, 0, 0]}>
                    <Cell fill="#6366f1" />
                    <Cell fill={t.ingresos >= t.puntoEquilibrio ? '#10b981' : '#ef4444'} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>

          {/* Clasificación */}
          <Card titulo="Clasificación de categorías">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm text-slate-500">Marcá cada categoría como fija o variable. Así se calculan el margen de contribución y el punto de equilibrio.</p>
              <button onClick={() => setShowClasificar(s => !s)} className="text-sm font-medium text-orange-600 shrink-0 ml-3">
                {showClasificar ? 'Ocultar' : 'Editar'}
              </button>
            </div>
            {showClasificar && (
              <ClasificadorCategorias categorias={data?.categorias || []} onSaved={cargar} />
            )}
          </Card>
        </div>
      )}

      {showCargar && (
        <CargarGastoModal
          categorias={data?.categorias || []}
          onClose={() => setShowCargar(false)}
          onSaved={() => { setShowCargar(false); cargar(); }}
        />
      )}
    </div>
  );
}

function Kpi({ label, valor, sub, icon, tono }: { label: string; valor: string; sub?: string; icon?: React.ReactNode; tono?: 'verde' | 'rojo' }) {
  const color = tono === 'verde' ? 'text-emerald-600' : tono === 'rojo' ? 'text-red-600' : 'text-slate-900';
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4">
      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 mb-1">
        {icon}<span className="truncate">{label}</span>
      </div>
      <div className={`text-xl font-bold ${color}`}>{valor}</div>
      {sub && <div className="text-xs text-slate-400 mt-0.5">{sub}</div>}
    </div>
  );
}

function Card({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4">
      <h3 className="font-semibold text-slate-800 text-sm mb-3">{titulo}</h3>
      {children}
    </div>
  );
}

function ClasificadorCategorias({ categorias, onSaved }: { categorias: Categoria[]; onSaved: () => void }) {
  const [saving, setSaving] = useState<number | null>(null);

  async function setTipo(id: number, tipo: string) {
    setSaving(id);
    try {
      const res = await fetch('/api/finanzas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoria_id: id, tipo }),
      });
      if (!res.ok) throw new Error('patch');
      toast.success('Categoría actualizada');
      onSaved();
    } catch {
      toast.error('No se pudo actualizar');
    } finally {
      setSaving(null);
    }
  }

  if (categorias.length === 0) {
    return <p className="text-sm text-slate-400">No hay categorías de gastos todavía.</p>;
  }

  return (
    <div className="space-y-1.5">
      {categorias.map(c => (
        <div key={c.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0">
          <span className="text-sm text-slate-700 truncate">{c.emoji} {c.nombre}</span>
          <div className="flex rounded-lg overflow-hidden border border-slate-200 shrink-0">
            <button onClick={() => setTipo(c.id, 'fijo')} disabled={saving === c.id}
              className={`px-3 py-1 text-xs font-medium ${c.tipo === 'fijo' ? 'bg-slate-700 text-white' : 'bg-white text-slate-500'}`}>
              Fijo
            </button>
            <button onClick={() => setTipo(c.id, 'variable')} disabled={saving === c.id}
              className={`px-3 py-1 text-xs font-medium ${c.tipo !== 'fijo' ? 'bg-orange-500 text-white' : 'bg-white text-slate-500'}`}>
              Variable
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function CargarGastoModal({ categorias, onClose, onSaved }: { categorias: Categoria[]; onClose: () => void; onSaved: () => void }) {
  const [monto, setMonto] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [nuevaCategoria, setNuevaCategoria] = useState('');
  const [fecha, setFecha] = useState(hoy());
  const [medio, setMedio] = useState('Efectivo');
  const [proveedor, setProveedor] = useState('');
  const [obs, setObs] = useState('');
  const [saving, setSaving] = useState(false);

  async function guardar() {
    const montoNum = parseInt(monto, 10);
    if (!montoNum || montoNum <= 0) { toast.error('Ingresá un monto válido'); return; }
    if (!categoriaId && !nuevaCategoria.trim()) { toast.error('Elegí o escribí una categoría'); return; }
    setSaving(true);
    try {
      const notas = [proveedor.trim(), medio, obs.trim()].filter(Boolean).join(' · ');
      const body: Record<string, unknown> = { fecha, monto: montoNum, notas };
      if (categoriaId) body.gasto_categoria_id = Number(categoriaId);
      else body.categoria_nombre = nuevaCategoria.trim();
      const res = await fetch('/api/gastos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('post');
      toast.success('Gasto cargado');
      onSaved();
    } catch {
      toast.error('No se pudo cargar el gasto');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-md max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-100 p-4 flex items-center justify-between">
          <h2 className="font-bold text-slate-900">Cargar gasto</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Monto</label>
            <input type="number" inputMode="numeric" value={monto} onChange={e => setMonto(e.target.value)}
              placeholder="0" autoFocus className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Categoría</label>
            <select value={categoriaId} onChange={e => setCategoriaId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
              <option value="">— Nueva categoría —</option>
              {categorias.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.nombre} ({c.tipo})</option>)}
            </select>
            {!categoriaId && (
              <input value={nuevaCategoria} onChange={e => setNuevaCategoria(e.target.value)}
                placeholder="Nombre de la nueva categoría"
                className="w-full mt-2 px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Fecha</label>
              <input type="date" value={fecha} onChange={e => setFecha(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Medio de pago</label>
              <select value={medio} onChange={e => setMedio(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                {MEDIOS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Proveedor (opcional)</label>
            <input value={proveedor} onChange={e => setProveedor(e.target.value)}
              placeholder="Nombre del proveedor" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Observaciones (opcional)</label>
            <input value={obs} onChange={e => setObs(e.target.value)}
              placeholder="Comprobante, nota, etc." className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
          </div>
        </div>
        <div className="sticky bottom-0 bg-white border-t border-slate-100 p-4 flex gap-2">
          <button onClick={onClose} className="flex-1 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium">Cancelar</button>
          <button onClick={guardar} disabled={saving}
            className="flex-1 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-sm font-medium flex items-center justify-center gap-1.5 disabled:opacity-60">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Guardar
          </button>
        </div>
      </div>
    </div>
  );
}
