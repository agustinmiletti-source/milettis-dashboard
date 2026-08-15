'use client';
import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts';
import { AlertTriangle, Package, FlaskConical, BookOpen, TrendingUp, TrendingDown, DollarSign, Wallet, ArrowUpDown, Users } from 'lucide-react';
import { Onboarding } from '@/components/Onboarding';
import { FinanceGate } from '@/components/FinanceGate';

interface DashboardData {
  sinPrecio: { nombre: string; updated_at: string }[];
  desactualizados: { nombre: string; updated_at: string }[];
  historial: { insumo_nombre: string; precio_anterior: number; precio_nuevo: number; fecha: string }[];
  stats: { totalInsumos: number; totalRecetas: number; totalMezclas: number };
}

interface Receta {
  id: number; nombre: string; costo_total: number; precio_venta: number;
  ganancia: number | null; margen: number | null; ingreso_diario: number;
  costo_por_unidad: number;
}

interface FinanzasData {
  periodo: string;
  meses: { mes: string; ingresos: number; gastos: number; resultado: number; margen: number }[];
  allMeses: { mes: string; ingresos: number; gastos: number; resultado: number; margen: number }[];
  totales: { ingresos: number; gastos: number; resultado: number; margen: number };
  topIngresos: { nombre: string; emoji: string; total: number }[];
  topGastos: { nombre: string; emoji: string; total: number }[];
  crecimiento: number;
}

interface Mesa {
  id: number;
  numero: number;
  estado: 'libre' | 'ocupada' | 'pagando';
}

const COLORS = ['#10b981', '#f59e0b', '#3b82f6', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];
const MESES_NOMBRE: Record<string, string> = {
  '01': 'Ene', '02': 'Feb', '03': 'Mar', '04': 'Abr', '05': 'May', '06': 'Jun',
  '07': 'Jul', '08': 'Ago', '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dic',
};

const METODOS = ['QR', 'Tarjeta de Debito', 'Tarjeta de Credito', 'Transferencia', 'Efectivo'];
const COMIS_DEFAULT: Record<string, number> = { 'QR': 0.8, 'Tarjeta de Debito': 1.5, 'Tarjeta de Credito': 3.5, 'Transferencia': 0, 'Efectivo': 0 };

function fmt(n: number) { return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n); }
function fmtK(n: number) { return n >= 1000000 ? `$${(n / 1000000).toFixed(1)}M` : n >= 1000 ? `$${(n / 1000).toFixed(0)}k` : `$${n}`; }
function mesLabel(mes: string) { const [y, m] = mes.split('-'); return `${MESES_NOMBRE[m]} ${y.slice(2)}`; }

const PERIODOS = [
  { key: 'mes', label: 'Este mes' },
  { key: 'trimestre', label: 'Trimestre' },
  { key: 'semestre', label: 'Semestre' },
  { key: 'anio', label: 'Año' },
];

export default function DashboardPage() {
  return (
    <FinanceGate>
      <DashboardInner />
    </FinanceGate>
  );
}

function DashboardInner() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [recetas, setRecetas] = useState<Receta[]>([]);
  const [finanzas, setFinanzas] = useState<FinanzasData | null>(null);
  const [periodo, setPeriodo] = useState('mes');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [ventasPorHora, setVentasPorHora] = useState<any[]>([]);
  const [periodoVentas, setPeriodoVentas] = useState('diario');
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [hoy, setHoy] = useState<{ total: number; cantidad: number; porMetodo: Record<string, number> } | null>(null);
  const [cajaInfo, setCajaInfo] = useState<{ abierta: boolean; esperado: number } | null>(null);
  const [topProductos, setTopProductos] = useState<{ nombre: string; unidades: number; ingresos: number }[]>([]);
  // Comisión por medio de pago (editable, guardada en el navegador).
  const [comisiones, setComisiones] = useState<Record<string, number>>(COMIS_DEFAULT);
  const [ventasMes, setVentasMes] = useState<Record<string, number>>({});
  useEffect(() => {
    try { const v = localStorage.getItem('milettis_comisiones_metodo'); if (v) setComisiones({ ...COMIS_DEFAULT, ...JSON.parse(v) }); } catch { /* ignore */ }
    fetch('/api/ventas?filtro=mes')
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        const byM: Record<string, number> = {};
        for (const v of (d?.ventas || [])) { const m = v.metodo_pago || 'Sin especificar'; byM[m] = (byM[m] || 0) + (v.monto_total || 0); }
        setVentasMes(byM);
      })
      .catch(() => {});
  }, []);
  function setComisionMetodo(m: string, val: number) {
    const next = { ...comisiones, [m]: val };
    setComisiones(next);
    try { localStorage.setItem('milettis_comisiones_metodo', JSON.stringify(next)); } catch { /* ignore */ }
  }

  useEffect(() => {
    fetch('/api/onboarding')
      .then(r => r.ok ? r.json() : { done: true })
      .then(d => { if (!d.done) setShowOnboarding(true); })
      .catch(() => {});
  }, []);

  function handleOnboardingComplete() {
    setShowOnboarding(false);
    fetch('/api/onboarding', { method: 'POST' }).catch(() => {});
  }

  const loadAll = () => {
    fetch('/api/dashboard')
      .then(r => { if (r.ok) return r.json(); return null; })
      .then(d => { if (d && !d.error) setData(d); else setData({ sinPrecio: [], desactualizados: [], historial: [], stats: { totalInsumos: 0, totalRecetas: 0, totalMezclas: 0 } }); })
      .catch(() => setData({ sinPrecio: [], desactualizados: [], historial: [], stats: { totalInsumos: 0, totalRecetas: 0, totalMezclas: 0 } }));
    fetch('/api/recetas')
      .then(r => { if (r.ok) return r.json(); return []; })
      .then(d => setRecetas(Array.isArray(d) ? d : []))
      .catch(() => setRecetas([]));
  };

  useEffect(() => { loadAll(); }, []);

  useEffect(() => {
    fetch('/api/mesas')
      .then(r => { if (r.ok) return r.json(); return []; })
      .then(d => setMesas(Array.isArray(d) ? d : []))
      .catch(() => setMesas([]));
  }, []);

  useEffect(() => {
    fetch(`/api/finanzas?periodo=${periodo}`)
      .then(r => { if (r.ok) return r.json(); return null; })
      .then(d => { if (d && !d.error) setFinanzas(d); })
      .catch(() => {});
  }, [periodo]);

  useEffect(() => {
    fetch(`/api/dashboard/ventas-por-hora?tipo=${periodoVentas}`)
      .then(r => { if (r.ok) return r.json(); return []; })
      .then(d => setVentasPorHora(Array.isArray(d) ? d : []))
      .catch(() => setVentasPorHora([]));
  }, [periodoVentas]);

  // Resumen de hoy (ventas del día + por método) y estado de caja
  useEffect(() => {
    fetch('/api/ventas?filtro=hoy')
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (!d) return;
        const vs = d.ventas || [];
        const porMetodo: Record<string, number> = {};
        let total = 0;
        vs.forEach((v: any) => {
          total += v.monto_total || 0;
          const m = v.metodo_pago || 'Sin especificar';
          porMetodo[m] = (porMetodo[m] || 0) + (v.monto_total || 0);
        });
        setHoy({ total, cantidad: vs.length, porMetodo });
      })
      .catch(() => {});
    fetch('/api/caja')
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (!d) return;
        const ca = d.cajaAbierta;
        setCajaInfo({ abierta: !!ca, esperado: ca ? (Number(ca.fondo_inicial) + (d.ventasEfectivo || 0)) : 0 });
      })
      .catch(() => {});
  }, []);

  // Productos más vendidos del mes (agregado desde las ventas)
  useEffect(() => {
    fetch('/api/ventas?filtro=mes')
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (!d) return;
        const map = new Map<string, { unidades: number; ingresos: number }>();
        (d.ventas || []).forEach((v: any) => (v.items || []).forEach((it: any) => {
          const cur = map.get(it.nombre) || { unidades: 0, ingresos: 0 };
          cur.unidades += it.cantidad || 0;
          cur.ingresos += (it.subtotal ?? (it.cantidad * it.precio_unitario)) || 0;
          map.set(it.nombre, cur);
        }));
        const arr = Array.from(map.entries())
          .map(([nombre, v]) => ({ nombre, ...v }))
          .sort((a, b) => b.unidades - a.unidades)
          .slice(0, 8);
        setTopProductos(arr);
      })
      .catch(() => {});
  }, []);

  if (!data) return <div className="flex items-center justify-center h-96"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600" /></div>;

  const recetasConVenta = recetas.filter(r => r.precio_venta > 0);
  const chartData = recetasConVenta.map(r => ({
    nombre: r.nombre.length > 15 ? r.nombre.slice(0, 15) + '...' : r.nombre,
    costo: Math.round(r.costo_por_unidad),
    ganancia: Math.round(r.ganancia || 0),
  }));

  const t = finanzas?.totales;
  const hasFinanzas = t && (t.ingresos > 0 || t.gastos > 0);

  // Neto por medio de pago (ventas del mes): aplica la comisión de cada método.
  const netoMetodos = (() => {
    const keys = Array.from(new Set([...METODOS, ...Object.keys(ventasMes)]));
    const rows = keys
      .map(m => { const bruto = ventasMes[m] || 0; const com = comisiones[m] ?? 0; return { m, bruto, com, neto: bruto * (1 - com / 100) }; })
      .filter(r => r.bruto > 0 || METODOS.includes(r.m));
    const brutoTotal = rows.reduce((s, r) => s + r.bruto, 0);
    const netoTotal = rows.reduce((s, r) => s + r.neto, 0);
    return { rows, brutoTotal, netoTotal };
  })();

  // Chart data for line/bar
  const finChartData = (finanzas?.meses || []).map(m => ({
    mes: mesLabel(m.mes),
    Ingresos: m.ingresos,
    Gastos: m.gastos,
    Resultado: m.resultado,
  }));

  // Top categories for pie charts
  const topIngTotal = finanzas?.topIngresos.reduce((s, c) => s + c.total, 0) || 1;
  const topGasTotal = finanzas?.topGastos.reduce((s, c) => s + c.total, 0) || 1;

  return (
    <div className="space-y-6">
      {showOnboarding && <Onboarding onComplete={handleOnboardingComplete} />}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500 text-sm">Vista general del negocio</p>
        </div>
        {/* Period selector */}
        <div className="flex bg-gray-100 rounded-lg p-0.5">
          {PERIODOS.map(p => (
            <button key={p.key} onClick={() => setPeriodo(p.key)}
              className={`px-3 py-1.5 text-sm rounded-md transition font-medium ${
                periodo === p.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Resumen de hoy */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-gray-500">Ventas de hoy</p>
            <p className="text-3xl font-bold text-gray-900">{fmt(hoy?.total || 0)}</p>
            <p className="text-xs text-gray-400">{hoy?.cantidad || 0} venta{(hoy?.cantidad || 0) === 1 ? '' : 's'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {hoy && Object.entries(hoy.porMetodo).sort(([, a], [, b]) => b - a).map(([m, v]) => (
              <div key={m} className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-center">
                <p className="text-[11px] text-gray-500">{m}</p>
                <p className="text-sm font-semibold text-gray-800">{fmt(v)}</p>
              </div>
            ))}
          </div>
          <a href="/caja" className="rounded-lg border border-gray-200 px-4 py-2 text-sm hover:bg-gray-50">
            {cajaInfo?.abierta
              ? <span className="text-gray-700">Caja abierta · esperado <strong>{fmt(cajaInfo.esperado)}</strong></span>
              : <span className="text-amber-700">Caja sin abrir →</span>}
          </a>
        </div>
      </div>

      {/* Financial KPIs */}
      {hasFinanzas ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <KPICard icon={<DollarSign size={20} />} label="Ingresos" value={fmt(t!.ingresos)} color="green"
            sub={finanzas!.crecimiento !== 0 ? `${finanzas!.crecimiento > 0 ? '+' : ''}${finanzas!.crecimiento.toFixed(1)}% vs mes ant.` : undefined}
            subColor={finanzas!.crecimiento >= 0 ? 'text-green-600' : 'text-red-600'} />
          <KPICard icon={<Wallet size={20} />} label="Gastos" value={fmt(t!.gastos)} color="red" />
          <KPICard icon={<ArrowUpDown size={20} />} label="Resultado" value={fmt(t!.resultado)}
            color={t!.resultado >= 0 ? 'green' : 'red'} />
          <KPICard icon={<TrendingUp size={20} />} label="Margen Neto" value={`${t!.margen.toFixed(1)}%`}
            color={t!.margen >= 20 ? 'green' : t!.margen >= 0 ? 'amber' : 'red'} />
          <KPICard icon={<AlertTriangle size={20} />} label="Sin precio" value={data.sinPrecio.length.toString()}
            color={data.sinPrecio.length > 0 ? 'red' : 'green'} />
          {mesas.length > 0 && (
            <KPICard icon={<Users size={20} />} label="Mesas"
              value={`${mesas.filter(m => m.estado === 'ocupada').length}/${mesas.length}`}
              color="blue"
              sub={`${Math.round((mesas.filter(m => m.estado === 'ocupada').length / mesas.length) * 100)}% ocupadas`} />
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <KPICard icon={<Package size={20} />} label="Insumos" value={data.stats.totalInsumos.toString()} color="blue" />
          <KPICard icon={<FlaskConical size={20} />} label="Mezclas" value={data.stats.totalMezclas.toString()} color="purple" />
          <KPICard icon={<BookOpen size={20} />} label="Recetas" value={data.stats.totalRecetas.toString()} color="amber" />
          <KPICard icon={<AlertTriangle size={20} />} label="Sin precio" value={data.sinPrecio.length.toString()}
            color={data.sinPrecio.length > 0 ? 'red' : 'green'} />
          {mesas.length > 0 && (
            <KPICard icon={<Users size={20} />} label="Mesas"
              value={`${mesas.filter(m => m.estado === 'ocupada').length}/${mesas.length}`}
              color="blue"
              sub={`${Math.round((mesas.filter(m => m.estado === 'ocupada').length / mesas.length) * 100)}% ocupadas`} />
          )}
        </div>
      )}

      {/* Ingreso neto por medio de pago (ventas del mes) */}
      {netoMetodos.brutoTotal > 0 && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
          <h3 className="font-semibold text-gray-900">Ingreso neto por medio de pago (este mes)</h3>
          <p className="mb-3 text-sm text-gray-500">Poné la comisión de cada medio; el neto se descuenta según cómo cobraste cada venta. Se guarda en este navegador.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-emerald-200 text-left text-xs uppercase text-emerald-700">
                  <th className="py-2 pr-3">Medio</th>
                  <th className="py-2 pr-3 text-right">Vendido</th>
                  <th className="py-2 pr-3 text-center">Comisión %</th>
                  <th className="py-2 text-right">Neto</th>
                </tr>
              </thead>
              <tbody>
                {netoMetodos.rows.map(r => (
                  <tr key={r.m} className="border-b border-emerald-100 last:border-0">
                    <td className="py-2 pr-3 font-medium text-gray-800">{r.m}</td>
                    <td className="py-2 pr-3 text-right text-gray-600">{fmt(r.bruto)}</td>
                    <td className="py-2 pr-3 text-center">
                      {METODOS.includes(r.m) ? (
                        <input type="number" step="0.1" min="0" value={r.com}
                          onChange={e => setComisionMetodo(r.m, Number(e.target.value) || 0)}
                          className="w-16 rounded-md border border-gray-300 px-2 py-1 text-sm" />
                      ) : <span className="text-gray-400">—</span>}
                    </td>
                    <td className="py-2 text-right font-semibold text-gray-900">{fmt(r.neto)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-emerald-300">
                  <td className="py-2 pr-3 font-semibold text-gray-800">Total</td>
                  <td className="py-2 pr-3 text-right text-gray-600">{fmt(netoMetodos.brutoTotal)}</td>
                  <td className="py-2 pr-3 text-center text-xs text-red-600">- {fmt(netoMetodos.brutoTotal - netoMetodos.netoTotal)}</td>
                  <td className="py-2 text-right text-lg font-bold text-emerald-700">{fmt(netoMetodos.netoTotal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Financial Charts */}
      {finChartData.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Income vs Expense bar chart */}
          <div className="bg-white rounded-xl border border-gray-200 p-5 lg:col-span-2">
            <h3 className="font-semibold text-gray-900 mb-4">Ingresos vs Gastos</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={finChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="mes" fontSize={11} />
                <YAxis fontSize={11} tickFormatter={fmtK} />
                <Tooltip formatter={(v: number) => fmt(v)} />
                <Legend />
                <Bar dataKey="Ingresos" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Gastos" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Result trend line */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="font-semibold text-gray-900 mb-4">Resultado Neto</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={finChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="mes" fontSize={11} />
                <YAxis fontSize={11} tickFormatter={fmtK} />
                <Tooltip formatter={(v: number) => fmt(v)} />
                <Line type="monotone" dataKey="Resultado" stroke="#3b82f6" strokeWidth={3} dot={{ r: 5, fill: '#3b82f6' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Ventas por Horarios */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-900">Ventas por Horarios</h3>
          <div className="flex gap-2">
            {[
              { key: 'diario', label: 'Hoy' },
              { key: 'semanal', label: 'Semana' },
              { key: 'mensual', label: 'Mes' },
            ].map(p => (
              <button key={p.key} onClick={() => setPeriodoVentas(p.key)}
                className={`px-3 py-1.5 text-sm rounded-md transition font-medium ${
                  periodoVentas === p.key ? 'bg-amber-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
        {ventasPorHora.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={ventasPorHora}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="hora" fontSize={11} />
              <YAxis fontSize={11} tickFormatter={fmtK} />
              <Tooltip formatter={(v: number) => fmt(v)} />
              <Legend />
              <Bar dataKey="venta" fill="#f59e0b" name="Ventas" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-80 flex items-center justify-center text-gray-500">
            <p>No hay datos de ventas disponibles</p>
          </div>
        )}
      </div>

      {/* Productos más vendidos */}
      {topProductos.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Productos más vendidos (este mes)</h3>
          <div className="space-y-2">
            {topProductos.map((p, i) => {
              const max = topProductos[0]?.unidades || 1;
              return (
                <div key={p.nombre} className="flex items-center gap-3">
                  <span className="w-5 text-sm text-gray-400">{i + 1}</span>
                  <div className="flex-1">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium text-gray-800">{p.nombre}</span>
                      <span className="text-gray-500">{p.unidades} u · {fmt(p.ingresos)}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-gray-100">
                      <div className="h-2 rounded-full bg-amber-500" style={{ width: `${Math.round((p.unidades / max) * 100)}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Category distribution pies */}
      {hasFinanzas && (finanzas!.topIngresos.length > 0 || finanzas!.topGastos.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {finanzas!.topIngresos.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-4">Ingresos por Canal</h3>
              <div className="flex items-center">
                <ResponsiveContainer width="50%" height={200}>
                  <PieChart>
                    <Pie data={finanzas!.topIngresos.map(c => ({ name: c.nombre, value: c.total }))}
                      cx="50%" cy="50%" outerRadius={80} innerRadius={40} dataKey="value" paddingAngle={2}>
                      {finanzas!.topIngresos.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => fmt(v)} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex-1 space-y-2">
                  {finanzas!.topIngresos.map((c, i) => (
                    <div key={c.nombre} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                        <span>{c.emoji} {c.nombre}</span>
                      </div>
                      <span className="font-medium">{(c.total / topIngTotal * 100).toFixed(0)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {finanzas!.topGastos.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-4">Gastos por Categoría</h3>
              <div className="flex items-center">
                <ResponsiveContainer width="50%" height={200}>
                  <PieChart>
                    <Pie data={finanzas!.topGastos.map(c => ({ name: c.nombre, value: c.total }))}
                      cx="50%" cy="50%" outerRadius={80} innerRadius={40} dataKey="value" paddingAngle={2}>
                      {finanzas!.topGastos.map((_, i) => <Cell key={i} fill={COLORS[(i + 3) % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => fmt(v)} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex-1 space-y-2">
                  {finanzas!.topGastos.map((c, i) => (
                    <div key={c.nombre} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS[(i + 3) % COLORS.length] }} />
                        <span>{c.emoji} {c.nombre}</span>
                      </div>
                      <span className="font-medium">{(c.total / gasCategTotal(finanzas!) * 100).toFixed(0)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Product profitability */}
      {chartData.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Rentabilidad por Producto</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="nombre" fontSize={11} />
              <YAxis fontSize={11} tickFormatter={(v) => `$${v}`} />
              <Tooltip formatter={(v: number) => fmt(v)} />
              <Legend />
              <Bar dataKey="costo" fill="#f59e0b" name="Costo" radius={[4, 4, 0, 0]} />
              <Bar dataKey="ganancia" fill="#10b981" name="Ganancia" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Alerts + History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {data.sinPrecio.length > 0 && (
          <div className="bg-white rounded-xl border border-red-200 p-5">
            <h3 className="font-semibold text-red-700 mb-3 flex items-center gap-2">
              <AlertTriangle size={16} /> Insumos sin precio ({data.sinPrecio.length})
            </h3>
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {data.sinPrecio.map((i, idx) => (
                <div key={idx} className="text-sm text-gray-700 py-1 px-2 bg-red-50 rounded">{i.nombre}</div>
              ))}
            </div>
          </div>
        )}

        {data.desactualizados.length > 0 && (
          <div className="bg-white rounded-xl border border-amber-200 p-5">
            <h3 className="font-semibold text-amber-700 mb-3 flex items-center gap-2">
              <AlertTriangle size={16} /> Precios desactualizados (+30 días)
            </h3>
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {data.desactualizados.map((i, idx) => (
                <div key={idx} className="text-sm text-gray-700 py-1 px-2 bg-amber-50 rounded flex justify-between">
                  <span>{i.nombre}</span>
                  <span className="text-xs text-amber-500">{new Date(i.updated_at).toLocaleDateString('es-AR')}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {data.historial.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="font-semibold text-gray-900 mb-3">Últimos Cambios de Precio</h3>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {data.historial.map((h, idx) => (
                <div key={idx} className="flex items-center justify-between text-sm py-1.5 px-2 bg-gray-50 rounded">
                  <span className="font-medium">{h.insumo_nombre}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-gray-400">{fmt(h.precio_anterior)}</span>
                    {h.precio_nuevo > h.precio_anterior
                      ? <TrendingUp size={14} className="text-red-500" />
                      : <TrendingDown size={14} className="text-green-500" />
                    }
                    <span className="font-medium">{fmt(h.precio_nuevo)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>


      {/* Tip if no financial data */}
      {!hasFinanzas && data.stats.totalInsumos > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-800">
          <p className="font-semibold mb-1">Cargá tus datos financieros</p>
          <p>Andá a <strong>Gastos</strong> e <strong>Ingresos</strong> en el menú para cargar los montos mensuales. Una vez cargados, vas a ver gráficos de Ingresos vs Gastos, distribución por categoría, y evolución del resultado neto.</p>
        </div>
      )}
    </div>
  );
}

function gasCategTotal(f: FinanzasData) { return f.topGastos.reduce((s, c) => s + c.total, 0) || 1; }

function KPICard({ icon, label, value, color, sub, subColor }: {
  icon: React.ReactNode; label: string; value: string; color: string;
  sub?: string; subColor?: string;
}) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    purple: 'bg-purple-50 text-purple-700 border-purple-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    green: 'bg-green-50 text-green-700 border-green-200',
  };
  return (
    <div className={`rounded-xl border p-4 ${colors[color]}`}>
      <div className="flex items-center gap-2 mb-1">{icon}<span className="text-sm font-medium">{label}</span></div>
      <div className="text-2xl font-bold">{value}</div>
      {sub && <div className={`text-xs mt-1 ${subColor || 'text-gray-500'}`}>{sub}</div>}
    </div>
  );
}
