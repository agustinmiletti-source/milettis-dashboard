'use client';
import { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { ResponsiveTable } from '@/components/ResponsiveTable';
import { EmptyState } from '@/components/EmptyState';

interface Receta {
  id: number; nombre: string; costo_total: number; costo_por_unidad: number;
  precio_venta: number; ganancia: number | null; margen: number | null;
  unidades_vendidas_dia: number; ingreso_diario: number; unidades_rinde: number;
}

interface GastosResumen { totalGastos: number; totalUnidadesMes: number; costoPorUnidad: number; }

function fmt(n: number) { return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n); }

export default function ResumenPage() {
  const [recetas, setRecetas] = useState<Receta[]>([]);
  const [gastos, setGastos] = useState<GastosResumen | null>(null);

  useEffect(() => {
    fetch('/api/recetas').then(r => r.ok ? r.json() : []).then(d => setRecetas(Array.isArray(d) ? d : [])).catch(() => {});
    fetch('/api/gastos/resumen').then(r => r.ok ? r.json() : null).then(d => { if (d && !d.error) setGastos(d); }).catch(() => {});
  }, []);

  const costoFijo = gastos?.costoPorUnidad || 0;

  const totalCosto = recetas.reduce((s, r) => s + r.costo_por_unidad, 0);
  const totalVenta = recetas.reduce((s, r) => s + (r.precio_venta || 0), 0);
  const totalIngresoDiario = recetas.reduce((s, r) => s + r.ingreso_diario, 0);

  // Real calculations including fixed costs
  const recetasConGastos = recetas.map(r => {
    const costoReal = r.costo_por_unidad + costoFijo;
    const gananciaReal = r.precio_venta ? r.precio_venta - costoReal : null;
    const margenReal = r.precio_venta ? (r.precio_venta - costoReal) / r.precio_venta : null;
    return { ...r, costoReal, gananciaReal, margenReal };
  });

  const totalGananciaReal = recetasConGastos.reduce((s, r) => s + (r.gananciaReal || 0), 0);
  const promedioMargenReal = totalVenta > 0 ? totalGananciaReal / totalVenta : 0;

  function exportCSV() {
    const headers = ['Producto', 'Costo Ingredientes', 'Gastos Fijos/u', 'Costo Real', 'Precio Venta', 'Ganancia Real', 'Margen Real %', 'Unid./día', 'Ingreso Diario', 'Estado'];
    const rows = recetasConGastos.map(r => [
      r.nombre,
      r.costo_por_unidad.toFixed(0),
      costoFijo.toFixed(0),
      r.costoReal.toFixed(0),
      (r.precio_venta || 0).toString(),
      (r.gananciaReal || 0).toFixed(0),
      r.margenReal !== null ? (r.margenReal * 100).toFixed(1) : '-',
      r.unidades_vendidas_dia.toString(),
      r.ingreso_diario.toFixed(0),
      r.margenReal === null ? 'Sin precio' : r.margenReal >= 0.6 ? 'Excelente' : r.margenReal >= 0.4 ? 'Aceptable' : 'Revisar',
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
          <p className="text-gray-500 text-sm">Rentabilidad real incluyendo gastos fijos</p>
        </div>
        <button onClick={exportCSV} className="flex items-center gap-2 bg-gray-800 text-white px-4 py-2 rounded-lg hover:bg-gray-900 text-sm font-medium">
          <Download size={16} /> Exportar CSV
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="text-xs text-gray-500 font-medium">Costo Promedio</div>
          <div className="text-xl font-bold text-gray-900 mt-1">{fmt(totalCosto / (recetas.length || 1))}</div>
        </div>
        <div className="bg-purple-50 rounded-xl border border-purple-200 p-4">
          <div className="text-xs text-purple-600 font-medium">Gastos Fijos/unidad</div>
          <div className="text-xl font-bold text-purple-700 mt-1">{costoFijo > 0 ? fmt(costoFijo) : '—'}</div>
          {gastos && gastos.totalGastos > 0 && (
            <div className="text-xs text-purple-500 mt-1">Total: {fmt(gastos.totalGastos)}/mes</div>
          )}
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="text-xs text-gray-500 font-medium">Venta Total</div>
          <div className="text-xl font-bold text-gray-900 mt-1">{fmt(totalVenta)}</div>
        </div>
        <div className={`rounded-xl border p-4 ${totalGananciaReal >= 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
          <div className={`text-xs font-medium ${totalGananciaReal >= 0 ? 'text-green-600' : 'text-red-600'}`}>Ganancia Real Total</div>
          <div className={`text-xl font-bold mt-1 ${totalGananciaReal >= 0 ? 'text-green-700' : 'text-red-700'}`}>{fmt(totalGananciaReal)}</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="text-xs text-gray-500 font-medium">Ingreso Diario</div>
          <div className="text-xl font-bold text-gray-900 mt-1">{fmt(totalIngresoDiario)}</div>
        </div>
      </div>

      {/* Table or empty state */}
      {recetas.length === 0 ? (
        <EmptyState
          icon={<FileText size={48} />}
          title="Sin datos para mostrar resumen"
          description="Crea recetas e insumos para ver el análisis de rentabilidad"
          actionLabel="Crear Receta"
          actionOnClick={() => window.location.href = '/recetas'}
          tips={['Carga primero los insumos con precios', 'Luego crea recetas con ingredientes', 'El resumen mostrará márgenes y proyecciones']}
        />
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <ResponsiveTable>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left px-4 py-3 font-semibold text-gray-600 whitespace-nowrap">N°</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600 whitespace-nowrap">Producto</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600 whitespace-nowrap">Costo Prod.</th>
                  {costoFijo > 0 && <th className="text-right px-4 py-3 font-semibold text-purple-600 whitespace-nowrap">G. Fijos/u</th>}
                  <th className="text-right px-4 py-3 font-semibold text-gray-600 whitespace-nowrap">Costo Real</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600 whitespace-nowrap">Precio Venta</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600 whitespace-nowrap">Ganancia</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600 whitespace-nowrap">Margen</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600 whitespace-nowrap">Unid./día</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600 whitespace-nowrap">Ingreso Diario</th>
                  <th className="text-center px-4 py-3 font-semibold text-gray-600 whitespace-nowrap">Estado</th>
                </tr>
              </thead>
              <tbody>
                {recetasConGastos.map((r, idx) => {
                  const m = r.margenReal;
                  const estado = m === null ? { label: 'Sin precio', bg: 'bg-gray-100 text-gray-600' }
                    : m >= 0.6 ? { label: 'Excelente', bg: 'bg-green-100 text-green-700' }
                    : m >= 0.4 ? { label: 'Aceptable', bg: 'bg-amber-100 text-amber-700' }
                    : { label: 'Revisar', bg: 'bg-red-100 text-red-700' };
                  return (
                    <tr key={r.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="px-4 py-3 text-gray-400">{idx + 1}</td>
                      <td className="px-4 py-3 font-medium">{r.nombre}</td>
                      <td className="px-4 py-3 text-right">{fmt(r.costo_por_unidad)}</td>
                      {costoFijo > 0 && <td className="px-4 py-3 text-right text-purple-600">{fmt(costoFijo)}</td>}
                      <td className="px-4 py-3 text-right font-medium">{fmt(r.costoReal)}</td>
                      <td className="px-4 py-3 text-right">{r.precio_venta ? fmt(r.precio_venta) : '-'}</td>
                      <td className={`px-4 py-3 text-right font-medium ${(r.gananciaReal || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {r.gananciaReal !== null ? fmt(r.gananciaReal) : '-'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {m !== null ? (
                          <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${m >= 0.6 ? 'bg-green-100 text-green-700' : m >= 0.4 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>
                            {(m * 100).toFixed(1)}%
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
                  {costoFijo > 0 && <td className="px-4 py-3 text-right text-purple-600">{fmt(costoFijo)}</td>}
                  <td className="px-4 py-3 text-right">{fmt(totalCosto + costoFijo * recetas.length)}</td>
                  <td className="px-4 py-3 text-right">{fmt(totalVenta)}</td>
                  <td className={`px-4 py-3 text-right ${totalGananciaReal >= 0 ? 'text-green-600' : 'text-red-600'}`}>{fmt(totalGananciaReal)}</td>
                  <td className="px-4 py-3 text-right">{(promedioMargenReal * 100).toFixed(1)}%</td>
                  <td className="px-4 py-3 text-right">{recetas.reduce((s, r) => s + r.unidades_vendidas_dia, 0)}</td>
                  <td className="px-4 py-3 text-right">{fmt(totalIngresoDiario)}</td>
                  <td className="px-4 py-3"></td>
                </tr>
              </tfoot>
            </table>
          </ResponsiveTable>
        </div>
      )}

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
        <strong>Márgenes saludables de referencia:</strong> Pan/Facturas: 55-70% · Pastelería/Tortas: 60-75% · Platos de restaurante: 65-80% · Sándwiches: 60-72% · Bebidas: 70-85%
        {costoFijo > 0 ? (
          <><br /><span className="text-green-700 font-medium">Los márgenes ya incluyen gastos fijos ({fmt(costoFijo)}/unidad).</span></>
        ) : (
          <><br /><span className="text-amber-600">Cargá los gastos mensuales en la sección Gastos para ver el margen real.</span></>
        )}
      </div>
    </div>
  );
}
