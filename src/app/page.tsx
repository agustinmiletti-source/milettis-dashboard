'use client';
import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { AlertTriangle, Package, FlaskConical, BookOpen, TrendingUp, TrendingDown } from 'lucide-react';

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

const COLORS = ['#f59e0b', '#10b981', '#ef4444', '#3b82f6', '#8b5cf6', '#ec4899'];

function fmt(n: number) { return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n); }

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [recetas, setRecetas] = useState<Receta[]>([]);
  const [seeded, setSeeded] = useState(false);

  useEffect(() => {
    fetch('/api/seed', { method: 'POST' }).then(() => {
      setSeeded(true);
    });
  }, []);

  useEffect(() => {
    if (!seeded) return;
    fetch('/api/dashboard').then(r => r.json()).then(setData);
    fetch('/api/recetas').then(r => r.json()).then(setRecetas);
  }, [seeded]);

  if (!data) return <div className="flex items-center justify-center h-96"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600" /></div>;

  const recetasConVenta = recetas.filter(r => r.precio_venta > 0);
  const chartData = recetasConVenta.map(r => ({
    nombre: r.nombre.length > 15 ? r.nombre.slice(0, 15) + '...' : r.nombre,
    costo: Math.round(r.costo_por_unidad),
    ganancia: Math.round((r.ganancia || 0)),
  }));

  const pieData = recetasConVenta.map(r => ({
    name: r.nombre,
    value: Math.round(r.costo_total),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 text-sm">Resumen de costos y márgenes</p>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<Package size={20} />} label="Insumos" value={data.stats.totalInsumos} color="blue" />
        <StatCard icon={<FlaskConical size={20} />} label="Mezclas" value={data.stats.totalMezclas} color="purple" />
        <StatCard icon={<BookOpen size={20} />} label="Recetas" value={data.stats.totalRecetas} color="amber" />
        <StatCard
          icon={<AlertTriangle size={20} />}
          label="Sin precio"
          value={data.sinPrecio.length}
          color={data.sinPrecio.length > 0 ? 'red' : 'green'}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {chartData.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="font-semibold text-gray-900 mb-4">Costo vs Ganancia por Producto</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="nombre" fontSize={11} />
                <YAxis fontSize={11} tickFormatter={(v) => `$${v}`} />
                <Tooltip formatter={(v: number) => fmt(v)} />
                <Bar dataKey="costo" fill="#f59e0b" name="Costo" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ganancia" fill="#10b981" name="Ganancia" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {pieData.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="font-semibold text-gray-900 mb-4">Distribución de Costos</h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" outerRadius={100} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} fontSize={11}>
                  {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v: number) => fmt(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {data.sinPrecio.length > 0 && (
          <div className="bg-white rounded-xl border border-red-200 p-5">
            <h3 className="font-semibold text-red-700 mb-3 flex items-center gap-2">
              <AlertTriangle size={16} /> Insumos sin precio cargado
            </h3>
            <div className="space-y-1 max-h-60 overflow-y-auto">
              {data.sinPrecio.map((i, idx) => (
                <div key={idx} className="text-sm text-gray-700 py-1 px-2 bg-red-50 rounded">{i.nombre}</div>
              ))}
            </div>
          </div>
        )}

        {data.historial.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="font-semibold text-gray-900 mb-3">Historial de Cambios de Precio</h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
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

      {/* Quick summary table */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h3 className="font-semibold text-gray-900 mb-4">Resumen Rápido de Productos</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-500">
                <th className="pb-2 font-medium">Producto</th>
                <th className="pb-2 font-medium text-right">Costo</th>
                <th className="pb-2 font-medium text-right">Precio Venta</th>
                <th className="pb-2 font-medium text-right">Ganancia</th>
                <th className="pb-2 font-medium text-right">Margen</th>
                <th className="pb-2 font-medium text-center">Estado</th>
              </tr>
            </thead>
            <tbody>
              {recetas.map(r => (
                <tr key={r.id} className="border-b border-gray-100">
                  <td className="py-2 font-medium">{r.nombre}</td>
                  <td className="py-2 text-right">{fmt(r.costo_por_unidad)}</td>
                  <td className="py-2 text-right">{r.precio_venta ? fmt(r.precio_venta) : '-'}</td>
                  <td className={`py-2 text-right ${(r.ganancia || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {r.ganancia !== null ? fmt(r.ganancia) : '-'}
                  </td>
                  <td className="py-2 text-right">
                    {r.margen !== null ? `${(r.margen * 100).toFixed(1)}%` : '-'}
                  </td>
                  <td className="py-2 text-center">
                    {r.margen === null ? '⚪' : r.margen >= 0.6 ? '🟢' : r.margen >= 0.4 ? '🟡' : '🔴'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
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
    </div>
  );
}
