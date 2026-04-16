'use client';
import { useEffect, useState, useCallback } from 'react';
import { DollarSign, Package, TrendingUp, Star } from 'lucide-react';
import { toast } from 'sonner';
import { SalesAnalyticsTable } from '@/components/SalesAnalyticsTable';

interface ProductoStats {
  receta_id: number | null;
  nombre: string;
  categoria: string;
  totalUnidades: number;
  totalIngresos: number;
  porcentajeIngresos: number;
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

interface AnalyticsData {
  periodo: string;
  fechas: { inicio: string; fin: string };
  resumen: {
    totalProductos: number;
    totalUnidades: number;
    totalIngresos: number;
    productoTopVentas: ProductoStats | null;
    productoTopIngresos: ProductoStats | null;
  };
  productos: ProductoStats[];
}

export default function AnalyticsPage() {
  const [periodo, setPeriodo] = useState<'diario' | 'semanal' | 'mensual'>('mensual');
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/analytics/sales-by-product?periodo=${periodo}`);
      if (!res.ok) {
        throw new Error('Error al cargar datos de análisis');
      }
      const result = await res.json();
      setData(result);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error desconocido');
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [periodo]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString('es-AR', { month: 'short', day: 'numeric' });
  };

  const formatCurrency = (amount: number) => {
    return `$${amount.toLocaleString('es-AR')}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">📊 Análisis de Ventas</h1>
          <p className="text-gray-500 text-sm mt-1">Control detallado de ventas por producto, patrones horarios y recomendaciones de stock</p>
        </div>
      </div>

      {/* Period Selector */}
      <div className="bg-white rounded-xl border p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center">
        <div className="flex-1">
          <label className="text-sm font-medium text-gray-600 block mb-2">Período</label>
          <div className="flex gap-2 flex-wrap">
            {(['diario', 'semanal', 'mensual'] as const).map(p => (
              <button
                key={p}
                onClick={() => setPeriodo(p)}
                className={`px-4 py-2 rounded-lg font-medium transition ${
                  periodo === p
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {p === 'diario' ? 'Hoy' : p === 'semanal' ? 'Esta semana' : 'Este mes'}
              </button>
            ))}
          </div>
        </div>
        {data && (
          <div className="sm:text-right">
            <p className="text-xs text-gray-500">Período</p>
            <p className="text-sm font-medium text-gray-900">
              {formatDate(data.fechas.inicio)} a {formatDate(data.fechas.fin)}
            </p>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total Productos */}
          <div className="bg-white rounded-xl shadow-sm border p-4">
            <div className="flex items-center gap-3">
              <div className="bg-blue-100 p-2 rounded-lg">
                <Package className="text-blue-600" size={20} />
              </div>
              <div>
                <p className="text-sm text-gray-500">Productos vendidos</p>
                <p className="text-xl font-bold text-gray-900">{data.resumen.totalProductos}</p>
              </div>
            </div>
          </div>

          {/* Total Unidades */}
          <div className="bg-white rounded-xl shadow-sm border p-4">
            <div className="flex items-center gap-3">
              <div className="bg-green-100 p-2 rounded-lg">
                <TrendingUp className="text-green-600" size={20} />
              </div>
              <div>
                <p className="text-sm text-gray-500">Total unidades</p>
                <p className="text-xl font-bold text-gray-900">{data.resumen.totalUnidades}</p>
              </div>
            </div>
          </div>

          {/* Total Ingresos */}
          <div className="bg-white rounded-xl shadow-sm border p-4">
            <div className="flex items-center gap-3">
              <div className="bg-emerald-100 p-2 rounded-lg">
                <DollarSign className="text-emerald-600" size={20} />
              </div>
              <div>
                <p className="text-sm text-gray-500">Total ingresos</p>
                <p className="text-xl font-bold text-gray-900">{formatCurrency(data.resumen.totalIngresos)}</p>
              </div>
            </div>
          </div>

          {/* Top Product */}
          <div className="bg-white rounded-xl shadow-sm border p-4">
            <div className="flex items-center gap-3">
              <div className="bg-yellow-100 p-2 rounded-lg">
                <Star className="text-yellow-600" size={20} />
              </div>
              <div>
                <p className="text-sm text-gray-500">Producto estrella</p>
                <p className="text-lg font-bold text-gray-900 truncate">
                  {data.resumen.productoTopVentas?.nombre || 'N/A'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Table */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">📈 Detalle de Ventas por Producto</h2>
        <SalesAnalyticsTable
          productos={data?.productos || []}
          loading={loading}
        />
      </div>

      {/* Info Box */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-800 space-y-2">
        <p className="font-semibold">💡 ¿Cómo usar esta información?</p>
        <ul className="list-disc list-inside space-y-1 text-blue-700">
          <li><strong>Stock Recomendado:</strong> Cantidad sugerida basada en ventas promedio (promedio diario × 3 días)</li>
          <li><strong>Tendencia:</strong> % de cambio respecto al período anterior. Positivo = crecimiento, Negativo = caída</li>
          <li><strong>Alertas:</strong> 🟢 OK (stock normal), 🟡 Bajo (&lt;7 días), 🟠 Crítico (&lt;3 días), 🔴 Parado (0 ventas)</li>
          <li><strong>Hora Pico:</strong> La hora del día con más ventas - útil para planificación de personal</li>
          <li><strong>Día Min/Máx:</strong> Identifica patrones de demanda semanal para mejor gestión de inventario</li>
        </ul>
      </div>
    </div>
  );
}
