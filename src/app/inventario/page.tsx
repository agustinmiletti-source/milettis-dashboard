'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { Plus, TrendingDown, AlertCircle, CheckCircle2, Package } from 'lucide-react';
import { toast } from 'sonner';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface Insumo {
  id: number;
  nombre: string;
  unidad: string;
  stock_actual: number;
  stock_minimo: number;
  punto_reorden: number;
  status: 'critico' | 'bajo' | 'ok';
}

interface Movimiento {
  id: number;
  insumo_id: number;
  tipo: string;
  cantidad: number;
  stock_anterior: number;
  stock_nuevo: number;
  descripcion: string;
  created_at: string;
  insumos?: { nombre: string; unidad: string };
}

interface ConsumoDiario {
  fecha: string;
  cantidad_consumida: number;
}

export default function InventarioPage() {
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [resumen, setResumen] = useState({ total: 0, criticos: 0, bajos: 0, ok: 0 });
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'resumen' | 'compra' | 'movimientos' | 'consumo'>('resumen');

  // Sumar stock state
  const [compraForm, setCompraForm] = useState({
    insumo_id: '',
    cantidad: '',
    precio_unitario: '',
    proveedor: '',
    notas: '',
  });
  const [compraSaving, setCompraSaving] = useState(false);

  // Consumo analysis state
  const [consumoInsumoId, setConsumoInsumoId] = useState<string>('');
  const [consumoData, setConsumoData] = useState<any>(null);
  const [consumoLoading, setConsumoLoading] = useState(false);

  // Load inventory resumen
  useEffect(() => {
    loadResumen();
    loadMovimientos();
  }, []);

  const loadResumen = async () => {
    try {
      const res = await fetch('/api/inventario');
      const data = await res.json();
      setInsumos(data.insumos || []);
      setResumen(data.resumen);
    } catch (error) {
      console.error('Error loading resumen:', error);
      toast.error('Error al cargar inventario');
    } finally {
      setLoading(false);
    }
  };

  const loadMovimientos = async () => {
    try {
      const res = await fetch('/api/inventario/movimientos?limit=50');
      const data = await res.json();
      setMovimientos(data.movimientos || []);
    } catch (error) {
      console.error('Error loading movimientos:', error);
    }
  };

  const handleRegistrarCompra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compraForm.insumo_id || !compraForm.cantidad || !compraForm.precio_unitario) {
      toast.error('Complete los campos requeridos');
      return;
    }

    setCompraSaving(true);
    try {
      const res = await fetch('/api/inventario/compra', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          insumo_id: parseInt(compraForm.insumo_id),
          cantidad: parseFloat(compraForm.cantidad),
          precio_unitario: parseFloat(compraForm.precio_unitario),
          proveedor: compraForm.proveedor || undefined,
          notas: compraForm.notas || undefined,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error || 'Error al registrar compra');
        return;
      }

      toast.success('Stock actualizado');
      setCompraForm({ insumo_id: '', cantidad: '', precio_unitario: '', proveedor: '', notas: '' });
      loadResumen();
      loadMovimientos();
    } catch (error) {
      console.error('Error:', error);
      toast.error('Error al registrar compra');
    } finally {
      setCompraSaving(false);
    }
  };

  const handleLoadConsumo = async (insumoId: string) => {
    if (!insumoId) return;

    setConsumoLoading(true);
    try {
      const res = await fetch(`/api/inventario/consumo?insumo_id=${insumoId}`);
      const data = await res.json();
      setConsumoData(data);
    } catch (error) {
      console.error('Error loading consumo:', error);
      toast.error('Error al cargar análisis de consumo');
    } finally {
      setConsumoLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'critico':
        return 'bg-red-100 border-red-200 text-red-800';
      case 'bajo':
        return 'bg-yellow-100 border-yellow-200 text-yellow-800';
      default:
        return 'bg-green-100 border-green-200 text-green-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'critico':
        return <AlertCircle className="w-5 h-5 text-red-600" />;
      case 'bajo':
        return <TrendingDown className="w-5 h-5 text-yellow-600" />;
      default:
        return <CheckCircle2 className="w-5 h-5 text-green-600" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Inventario</h1>
          <p className="text-slate-600">Gestion de stock e insumos. Las compras actualizan cantidades, no gastos financieros.</p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/recetas"
            className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white hover:bg-orange-600"
          >
            <Plus className="h-4 w-4" />
            Gestionar mercadería
          </Link>
          <Package className="w-10 h-10 text-orange-500" />
        </div>
      </div>

      {/* Resumen Cards */}
      {!loading && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-lg border border-slate-200 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600">Total Insumos</p>
                <p className="text-2xl font-bold text-slate-900">{resumen.total}</p>
              </div>
              <Package className="w-8 h-8 text-slate-400" />
            </div>
          </div>

          <div className="bg-red-50 rounded-lg border border-red-200 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-red-700">Críticos</p>
                <p className="text-2xl font-bold text-red-900">{resumen.criticos}</p>
              </div>
              <AlertCircle className="w-8 h-8 text-red-600" />
            </div>
          </div>

          <div className="bg-yellow-50 rounded-lg border border-yellow-200 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-yellow-700">Bajos</p>
                <p className="text-2xl font-bold text-yellow-900">{resumen.bajos}</p>
              </div>
              <TrendingDown className="w-8 h-8 text-yellow-600" />
            </div>
          </div>

          <div className="bg-green-50 rounded-lg border border-green-200 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-green-700">OK</p>
                <p className="text-2xl font-bold text-green-900">{resumen.ok}</p>
              </div>
              <CheckCircle2 className="w-8 h-8 text-green-600" />
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="bg-white rounded-lg border border-slate-200">
        <div className="border-b border-slate-200 flex">
          {['resumen', 'compra', 'movimientos', 'consumo'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`px-6 py-3 font-medium text-sm border-b-2 transition-colors ${
                activeTab === tab
                  ? 'border-orange-500 text-orange-600 bg-orange-50'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'resumen' && 'Stock'}
              {tab === 'compra' && 'Sumar stock'}
              {tab === 'movimientos' && 'Movimientos'}
              {tab === 'consumo' && 'Consumo'}
            </button>
          ))}
        </div>

        <div className="p-6">
          {/* RESUMEN TAB */}
          {activeTab === 'resumen' && (
            <div className="space-y-4">
              <div className="flex gap-2 mb-4">
                {['critico', 'bajo', 'ok'].map((status) => (
                  <button
                    key={status}
                    onClick={() => {
                      // Filter logic would go here
                      toast.info(`Filtrando: ${status}`);
                    }}
                    className={`px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(status)}`}
                  >
                    {status === 'critico' && '🔴 Crítico'}
                    {status === 'bajo' && '🟡 Bajo'}
                    {status === 'ok' && '🟢 OK'}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className="text-left py-3 px-4 font-medium text-slate-700">Insumo</th>
                      <th className="text-center py-3 px-4 font-medium text-slate-700">Stock Actual</th>
                      <th className="text-center py-3 px-4 font-medium text-slate-700">Mínimo</th>
                      <th className="text-center py-3 px-4 font-medium text-slate-700">Reorden</th>
                      <th className="text-center py-3 px-4 font-medium text-slate-700">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {insumos.map((insumo) => (
                      <tr key={insumo.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="py-3 px-4 font-medium text-slate-900">{insumo.nombre}</td>
                        <td className="py-3 px-4 text-center text-slate-600">
                          {insumo.stock_actual} {insumo.unidad}
                        </td>
                        <td className="py-3 px-4 text-center text-slate-600">{insumo.stock_minimo}</td>
                        <td className="py-3 px-4 text-center text-slate-600">{insumo.punto_reorden}</td>
                        <td className="py-3 px-4 text-center">
                          <div className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(insumo.status)}`}>
                            {getStatusIcon(insumo.status)}
                            {insumo.status.charAt(0).toUpperCase() + insumo.status.slice(1)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* COMPRA TAB */}
          {activeTab === 'compra' && (
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-800">
                  <strong>Importante:</strong> Stock controla cantidades disponibles. Sumar stock no registra gastos. Para registrar plata gastada en mercadería, usá Gastos → Mercadería o Tickets y facturas.
                </p>
              </div>
              <form onSubmit={handleRegistrarCompra} className="max-w-md space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Insumo <span className="text-red-500">*</span>
                </label>
                <select
                  value={compraForm.insumo_id}
                  onChange={(e) => setCompraForm({ ...compraForm, insumo_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                >
                  <option value="">-- Selecciona insumo --</option>
                  {insumos.map((insumo) => (
                    <option key={insumo.id} value={insumo.id}>
                      {insumo.nombre} ({insumo.stock_actual} {insumo.unidad})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Cantidad <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={compraForm.cantidad}
                  onChange={(e) => setCompraForm({ ...compraForm, cantidad: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  placeholder="Ej: 5.5"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Precio Unitario <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={compraForm.precio_unitario}
                  onChange={(e) => setCompraForm({ ...compraForm, precio_unitario: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  placeholder="Ej: 100"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Proveedor (Opcional)
                </label>
                <input
                  type="text"
                  value={compraForm.proveedor}
                  onChange={(e) => setCompraForm({ ...compraForm, proveedor: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  placeholder="Ej: Mayorista XYZ"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Notas (Opcional)
                </label>
                <textarea
                  value={compraForm.notas}
                  onChange={(e) => setCompraForm({ ...compraForm, notas: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  rows={3}
                  placeholder="Ej: Proveedor de confianza, buena calidad"
                />
              </div>

              <button
                type="submit"
                disabled={compraSaving}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-md font-medium hover:bg-orange-600 disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                {compraSaving ? 'Actualizando...' : 'Actualizar stock'}
              </button>
              </form>
            </div>
          )}

          {/* MOVIMIENTOS TAB */}
          {activeTab === 'movimientos' && (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className="text-left py-3 px-4 font-medium text-slate-700">Fecha</th>
                      <th className="text-left py-3 px-4 font-medium text-slate-700">Insumo</th>
                      <th className="text-center py-3 px-4 font-medium text-slate-700">Tipo</th>
                      <th className="text-center py-3 px-4 font-medium text-slate-700">Cantidad</th>
                      <th className="text-center py-3 px-4 font-medium text-slate-700">Stock Anterior → Nuevo</th>
                      <th className="text-left py-3 px-4 font-medium text-slate-700">Descripción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movimientos.map((mov) => (
                      <tr key={mov.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="py-3 px-4 text-slate-600">
                          {new Date(mov.created_at).toLocaleDateString('es-AR')}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {(mov.insumos as any)?.nombre || 'Insumo'}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            mov.tipo === 'compra' ? 'bg-green-100 text-green-800' :
                            mov.tipo === 'consumo' ? 'bg-blue-100 text-blue-800' :
                            mov.tipo === 'ajuste' ? 'bg-yellow-100 text-yellow-800' :
                            'bg-slate-100 text-slate-800'
                          }`}>
                            {mov.tipo}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center text-slate-600">{mov.cantidad}</td>
                        <td className="py-3 px-4 text-center text-slate-600 text-xs">
                          {mov.stock_anterior} → {mov.stock_nuevo}
                        </td>
                        <td className="py-3 px-4 text-slate-600 text-xs">{mov.descripcion}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CONSUMO TAB */}
          {activeTab === 'consumo' && (
            <div className="space-y-6">
              <div className="max-w-xs">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Selecciona un insumo para analizar
                </label>
                <select
                  value={consumoInsumoId}
                  onChange={(e) => {
                    setConsumoInsumoId(e.target.value);
                    if (e.target.value) {
                      handleLoadConsumo(e.target.value);
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                >
                  <option value="">-- Selecciona insumo --</option>
                  {insumos.map((insumo) => (
                    <option key={insumo.id} value={insumo.id}>
                      {insumo.nombre}
                    </option>
                  ))}
                </select>
              </div>

              {consumoLoading && <div className="text-slate-600">Cargando análisis...</div>}

              {consumoData && !consumoLoading && (
                <div className="space-y-6">
                  {/* Statistics */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="bg-blue-50 rounded-lg border border-blue-200 p-4">
                      <p className="text-sm text-blue-700">Total Consumido</p>
                      <p className="text-2xl font-bold text-blue-900">
                        {consumoData.estadisticas.total_consumido.toFixed(2)}
                      </p>
                      <p className="text-xs text-blue-600 mt-1">{consumoData.insumo.unidad}</p>
                    </div>

                    <div className="bg-purple-50 rounded-lg border border-purple-200 p-4">
                      <p className="text-sm text-purple-700">Promedio Diario</p>
                      <p className="text-2xl font-bold text-purple-900">
                        {consumoData.estadisticas.promedio_diario.toFixed(2)}
                      </p>
                      <p className="text-xs text-purple-600 mt-1">{consumoData.insumo.unidad}/día</p>
                    </div>

                    <div className="bg-orange-50 rounded-lg border border-orange-200 p-4">
                      <p className="text-sm text-orange-700">Días Restantes</p>
                      <p className="text-2xl font-bold text-orange-900">
                        {consumoData.proyecciones.dias_restantes.toFixed(1)}
                      </p>
                      <p className="text-xs text-orange-600 mt-1">al consumo actual</p>
                    </div>

                    <div className="bg-green-50 rounded-lg border border-green-200 p-4">
                      <p className="text-sm text-green-700">Compra Sugerida</p>
                      <p className="text-2xl font-bold text-green-900">
                        {consumoData.proyecciones.proxima_compra_sugerida.toFixed(2)}
                      </p>
                      <p className="text-xs text-green-600 mt-1">{consumoData.insumo.unidad}</p>
                    </div>
                  </div>

                  {/* Chart */}
                  {consumoData.consumo_historico.length > 0 && (
                    <div className="bg-white rounded-lg border border-slate-200 p-4">
                      <h3 className="font-semibold text-slate-900 mb-4">Consumo Últimos 30 Días</h3>
                      <ResponsiveContainer width="100%" height={300}>
                        <LineChart data={consumoData.consumo_historico}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis
                            dataKey="fecha"
                            tick={{ fontSize: 12 }}
                            interval={Math.floor((consumoData.consumo_historico.length - 1) / 5)}
                          />
                          <YAxis tick={{ fontSize: 12 }} />
                          <Tooltip formatter={(value: any) => value.toFixed(2)} />
                          <Legend />
                          <Line
                            type="monotone"
                            dataKey="cantidad_consumida"
                            stroke="#f97316"
                            name="Consumo (unidades)"
                            dot={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  {/* Alert */}
                  <div className={`rounded-lg border p-4 ${
                    consumoData.proyecciones.dias_restantes < 3
                      ? 'bg-red-50 border-red-200'
                      : consumoData.proyecciones.dias_restantes < 7
                      ? 'bg-yellow-50 border-yellow-200'
                      : 'bg-green-50 border-green-200'
                  }`}>
                    <p className={`font-semibold ${
                      consumoData.proyecciones.dias_restantes < 3
                        ? 'text-red-900'
                        : consumoData.proyecciones.dias_restantes < 7
                        ? 'text-yellow-900'
                        : 'text-green-900'
                    }`}>
                      📅 Se agota aproximadamente el {consumoData.proyecciones.fecha_agotamiento}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
