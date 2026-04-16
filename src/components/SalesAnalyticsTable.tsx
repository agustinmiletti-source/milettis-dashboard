'use client';
import { useState } from 'react';
import { ChevronUp, ChevronDown, AlertCircle, TrendingUp, TrendingDown } from 'lucide-react';
import { ResponsiveTable } from '@/components/ResponsiveTable';

interface ChannelMetrics {
  totalUnidades: number;
  totalIngresos: number;
  ventasPromedioDia: number;
  diaMaximo: { fecha: string; cantidad: number };
  diaMinimo: { fecha: string; cantidad: number };
  horaMaxima: { hora: string; cantidad: number };
}

interface ProductoStats {
  receta_id: number | null;
  nombre: string;
  categoria: string;
  ventasLocal?: ChannelMetrics;
  ventasOnline?: ChannelMetrics;
  totalUnidades: number;
  totalIngresos: number;
  porcentajeIngresos: number;
  porcentajeLocal?: number;
  porcentajeOnline?: number;
  diaMaximo: { fecha: string; cantidad: number };
  diaMinimo: { fecha: string; cantidad: number };
  horaMaxima: { hora: string; cantidad: number };
  ventasPromedioDia: number;
  ventasUltimos7Dias: number;
  tendencia: { porcentaje: number; direccion: 'up' | 'down' };
  stockActual: number;
  stockRecomendado: number;
  alerta: null | 'parado' | 'critico' | 'bajo';
}

type SortKey = 'nombre' | 'totalUnidades' | 'totalIngresos' | 'tendencia' | 'stockRecomendado';
type SortDir = 'asc' | 'desc';

interface SalesAnalyticsTableProps {
  productos: ProductoStats[];
  loading?: boolean;
}

export function SalesAnalyticsTable({ productos, loading }: SalesAnalyticsTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('totalUnidades');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const sortedProductos = [...productos].sort((a, b) => {
    let aVal: any = a[sortKey];
    let bVal: any = b[sortKey];

    if (sortKey === 'tendencia') {
      aVal = a.tendencia.porcentaje;
      bVal = b.tendencia.porcentaje;
    }

    if (typeof aVal === 'number' && typeof bVal === 'number') {
      return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
    }

    aVal = String(aVal).toLowerCase();
    bVal = String(bVal).toLowerCase();
    return sortDir === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
  });

  const getAlertaBadge = (alerta: ProductoStats['alerta']) => {
    if (alerta === 'parado') {
      return <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-medium">🔴 Parado</span>;
    }
    if (alerta === 'critico') {
      return <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-medium">🟠 Crítico</span>;
    }
    if (alerta === 'bajo') {
      return <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full font-medium">🟡 Bajo</span>;
    }
    return <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">🟢 OK</span>;
  };

  const SortHeader = ({ label, sortKeyVal }: { label: string; sortKeyVal: SortKey }) => (
    <th
      className="px-4 py-3 font-medium text-left text-gray-600 text-sm cursor-pointer hover:bg-gray-100 transition"
      onClick={() => toggleSort(sortKeyVal)}
    >
      <div className="flex items-center gap-1">
        {label}
        {sortKey === sortKeyVal && (
          sortDir === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />
        )}
      </div>
    </th>
  );

  if (loading) {
    return (
      <div className="bg-white rounded-xl border overflow-hidden">
        <div className="flex items-center justify-center p-12">
          <p className="text-gray-500">Cargando datos...</p>
        </div>
      </div>
    );
  }

  if (productos.length === 0) {
    return (
      <div className="bg-white rounded-xl border overflow-hidden">
        <div className="flex items-center justify-center p-12">
          <div className="text-center">
            <AlertCircle size={48} className="mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500">No hay datos de ventas para mostrar en este período</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border overflow-hidden">
      <ResponsiveTable>
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50 border-b">
              <SortHeader label="📦 Producto" sortKeyVal="nombre" />
              <th className="px-4 py-3 font-medium text-gray-600 text-sm">🏪 Local</th>
              <th className="px-4 py-3 font-medium text-gray-600 text-sm">🛒 Online</th>
              <SortHeader label="📊 Vendido" sortKeyVal="totalUnidades" />
              <SortHeader label="💰 Ingresos" sortKeyVal="totalIngresos" />
              <th className="px-4 py-3 font-medium text-gray-600 text-sm">% Total</th>
              <th className="px-4 py-3 font-medium text-gray-600 text-sm">📍 Días Min/Máx</th>
              <th className="px-4 py-3 font-medium text-gray-600 text-sm">⏰ Hora Pico</th>
              <SortHeader label="📈 Tendencia" sortKeyVal="tendencia" />
              <th className="px-4 py-3 font-medium text-gray-600 text-sm">🎯 Stock Rec.</th>
              <th className="px-4 py-3 font-medium text-gray-600 text-sm">⚠️ Alerta</th>
            </tr>
          </thead>
          <tbody>
            {sortedProductos.map((p, idx) => (
              <tr key={`${p.receta_id || p.nombre}-${idx}`} className="border-b hover:bg-gray-50 transition">
                {/* Producto */}
                <td className="px-4 py-3">
                  <div>
                    <p className="font-medium text-gray-900">{p.nombre}</p>
                    <p className="text-xs text-gray-500">{p.categoria}</p>
                  </div>
                </td>

                {/* Local */}
                <td className="px-4 py-3">
                  <div>
                    <p className="font-semibold text-gray-900">{p.ventasLocal?.totalUnidades || 0}</p>
                    <p className="text-xs text-gray-500">{(p.ventasLocal?.ventasPromedioDia || 0).toFixed(1)}/día</p>
                    {p.porcentajeLocal !== undefined && (
                      <p className="text-xs text-gray-400 mt-1">{p.porcentajeLocal.toFixed(1)}%</p>
                    )}
                  </div>
                </td>

                {/* Online */}
                <td className="px-4 py-3">
                  <div>
                    <p className="font-semibold text-gray-900">{p.ventasOnline?.totalUnidades || 0}</p>
                    <p className="text-xs text-gray-500">{(p.ventasOnline?.ventasPromedioDia || 0).toFixed(1)}/día</p>
                    {p.porcentajeOnline !== undefined && (
                      <p className="text-xs text-gray-400 mt-1">{p.porcentajeOnline.toFixed(1)}%</p>
                    )}
                  </div>
                </td>

                {/* Total Vendido */}
                <td className="px-4 py-3">
                  <div>
                    <p className="font-semibold text-gray-900">{p.totalUnidades}</p>
                    <p className="text-xs text-gray-500">{p.ventasPromedioDia.toFixed(1)}/día</p>
                  </div>
                </td>

                {/* Ingresos */}
                <td className="px-4 py-3 text-right">
                  <p className="font-semibold text-gray-900">${p.totalIngresos.toLocaleString('es-AR')}</p>
                  <p className="text-xs text-gray-500">Últimos 7: {p.ventasUltimos7Dias} u.</p>
                </td>

                {/* % del Total */}
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 bg-gray-200 rounded-full h-2 min-w-[30px]">
                      <div
                        className="bg-blue-500 h-2 rounded-full transition-all"
                        style={{ width: `${Math.min(p.porcentajeIngresos, 100)}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium text-gray-600 w-12 text-right">{p.porcentajeIngresos.toFixed(1)}%</span>
                  </div>
                </td>

                {/* Día Mínimo/Máximo */}
                <td className="px-4 py-3 text-sm">
                  <div className="space-y-0.5">
                    <p className="text-gray-700">
                      Min: <span className="font-medium">{p.diaMinimo.cantidad}</span> ({p.diaMinimo.fecha.split('-').slice(1).join('-')})
                    </p>
                    <p className="text-gray-700">
                      Máx: <span className="font-medium">{p.diaMaximo.cantidad}</span> ({p.diaMaximo.fecha.split('-').slice(1).join('-')})
                    </p>
                  </div>
                </td>

                {/* Hora Pico */}
                <td className="px-4 py-3 text-center">
                  <div>
                    <p className="font-semibold text-lg text-gray-900">{p.horaMaxima.hora}</p>
                    <p className="text-xs text-gray-500">{p.horaMaxima.cantidad} u.</p>
                  </div>
                </td>

                {/* Tendencia */}
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    {p.tendencia.direccion === 'up' ? (
                      <TrendingUp size={18} className="text-green-600" />
                    ) : (
                      <TrendingDown size={18} className="text-red-600" />
                    )}
                    <span className={`font-semibold ${p.tendencia.direccion === 'up' ? 'text-green-600' : 'text-red-600'}`}>
                      {p.tendencia.porcentaje > 0 ? '+' : ''}{p.tendencia.porcentaje}%
                    </span>
                  </div>
                </td>

                {/* Stock Recomendado */}
                <td className="px-4 py-3 text-center">
                  <div className="bg-blue-50 rounded-lg p-2">
                    <p className="font-semibold text-lg text-blue-700">{p.stockRecomendado}</p>
                    <p className="text-xs text-blue-600">unidades</p>
                  </div>
                </td>

                {/* Alerta */}
                <td className="px-4 py-3 text-center">
                  {getAlertaBadge(p.alerta)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ResponsiveTable>
    </div>
  );
}
