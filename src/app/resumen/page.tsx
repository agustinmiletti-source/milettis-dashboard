'use client';
import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

interface Receta {
  id: number; nombre: string; costo_total: number; costo_por_unidad: number;
  precio_venta: number; ganancia: number | null; margen: number | null;
  unidades_vendidas_dia: number; ingreso_diario: number; unidades_rinde: number;
}

function fmt(n: number) { return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n); }

export default function ResumenPage() {
  const [recetas, setRecetas] = useState<Receta[]>([]);

  useEffect(() => {
    fetch('/api/recetas').then(r => r.json()).then(setRecetas);
  }, []);

  const totalCosto = recetas.reduce((s, r) => s + r.costo_por_unidad, 0);
  const totalVenta = recetas.reduce((s, r) => s + (r.precio_venta || 0), 0);
  const totalGanancia = recetas.reduce((s, r) => s + (r.ganancia || 0), 0);
  const totalIngresoDiario = recetas.reduce((s, r) => s + r.ingreso_diario, 0);
  const promedioMargen = totalVenta > 0 ? totalGanancia / totalVenta : 0;

  function exportCSV() {
    const headers = ['Producto', 'Costo Total', 'Precio Venta', 'Ganancia', 'Margen %', 'Unid./día', 'Ingreso Diario', 'Estado'];
    const rows = recetas.map(r => [
      r.nombre,
      r.costo_por_unidad.toFixed(0),
      (r.precio_venta || 0).toString(),
      (r.ganancia || 0).toFixed(0),
      r.margen !== null ? (r.margen * 100).toFixed(1) : '-',
      r.unidades_vendidas_dia.toString(),
      r.ingreso_diario.toFixed(0),
      r.margen === null ? 'Sin precio' : r.margen >= 0.6 ? 'Excelente' : r.margen >= 0.4 ? 'Aceptable' : 'Revisar',
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'resumen_milettis.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Resumen por Producto</h1>
          <p className="text-gray-500 text-sm">Rentabilidad de todos los productos</p>
        </div>
        <button onClick={exportCSV} className="flex items-center gap-2 bg-gray-800 text-white px-4 py-2 rounded-lg hover:bg-gray-900 text-sm font-medium">
          <Download size={16} /> Exportar CSV
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="text-xs text-gray-500 font-medium">Costo Total Promedio</div>
          <div className="text-xl font-bold text-gray-900 mt-1">{fmt(totalCosto / (recetas.length || 1))}</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="text-xs text-gray-500 font-medium">Venta Total</div>
          <div className="text-xl font-bold text-gray-900 mt-1">{fmt(totalVenta)}</div>
        </div>
        <div className={`rounded-xl border p-4 ${totalGanancia >= 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
          <div className={`text-xs font-medium ${totalGanancia >= 0 ? 'text-green-600' : 'text-red-600'}`}>Ganancia Total</div>
          <div className={`text-xl font-bold mt-1 ${totalGanancia >= 0 ? 'text-green-700' : 'text-red-700'}`}>{fmt(totalGanancia)}</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="text-xs text-gray-500 font-medium">Ingreso Diario Estimado</div>
          <div className="text-xl font-bold text-gray-900 mt-1">{fmt(totalIngresoDiario)}</div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-4 py-3 font-semibold text-gray-600">N°</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">Producto</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Costo Total</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Precio Venta</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Ganancia</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Margen</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Unid./día</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Ingreso Diario</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-600">Estado</th>
              </tr>
            </thead>
            <tbody>
              {recetas.map((r, idx) => {
                const estado = r.margen === null ? { label: 'Sin precio', bg: 'bg-gray-100 text-gray-600' }
                  : r.margen >= 0.6 ? { label: 'Excelente', bg: 'bg-green-100 text-green-700' }
                  : r.margen >= 0.4 ? { label: 'Aceptable', bg: 'bg-amber-100 text-amber-700' }
                  : { label: 'Revisar', bg: 'bg-red-100 text-red-700' };
                return (
                  <tr key={r.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-400">{idx + 1}</td>
                    <td className="px-4 py-3 font-medium">{r.nombre}</td>
                    <td className="px-4 py-3 text-right">{fmt(r.costo_por_unidad)}</td>
                    <td className="px-4 py-3 text-right">{r.precio_venta ? fmt(r.precio_venta) : '-'}</td>
                    <td className={`px-4 py-3 text-right font-medium ${(r.ganancia || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {r.ganancia !== null ? fmt(r.ganancia) : '-'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.margen !== null ? (
                        <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${r.margen >= 0.6 ? 'bg-green-100 text-green-700' : r.margen >= 0.4 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>
                          {(r.margen * 100).toFixed(1)}%
                        </span>
                      ) : '-'}
                    </td>
                    <td className="px-4 py-3 text-right">{r.unidades_vendidas_dia}</td>
                    <td className="px-4 py-3 text-right">{fmt(r.ingreso_diario)}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${estado.bg}`}>{estado.label}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-gray-50 font-semibold">
                <td className="px-4 py-3" colSpan={2}>TOTALES / PROMEDIOS</td>
                <td className="px-4 py-3 text-right">{fmt(totalCosto)}</td>
                <td className="px-4 py-3 text-right">{fmt(totalVenta)}</td>
                <td className={`px-4 py-3 text-right ${totalGanancia >= 0 ? 'text-green-600' : 'text-red-600'}`}>{fmt(totalGanancia)}</td>
                <td className="px-4 py-3 text-right">{(promedioMargen * 100).toFixed(1)}%</td>
                <td className="px-4 py-3 text-right">{recetas.reduce((s, r) => s + r.unidades_vendidas_dia, 0)}</td>
                <td className="px-4 py-3 text-right">{fmt(totalIngresoDiario)}</td>
                <td className="px-4 py-3"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
        <strong>Márgenes saludables de referencia:</strong> Pan/Facturas: 55-70% · Pastelería/Tortas: 60-75% · Platos de restaurante: 65-80% · Sándwiches: 60-72% · Bebidas: 70-85%
        <br /><span className="text-amber-600">El margen bruto no incluye gastos fijos (alquiler, sueldos, impuestos).</span>
      </div>
    </div>
  );
}
