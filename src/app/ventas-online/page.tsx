'use client';
import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Truck, TrendingUp, DollarSign } from 'lucide-react';
import { toast } from 'sonner';
import { VentaSchema } from '@/lib/validation';
import { useFormValidation } from '@/hooks/useFormValidation';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ResponsiveTable } from '@/components/ResponsiveTable';
import { EmptyState } from '@/components/EmptyState';
import { VentaForm } from '@/components/VentaForm';
import { ResumenVentas } from '@/components/ResumenVentas';

interface Venta {
  id: number;
  fecha_venta: string;
  fecha_hora: string;
  monto_total: number;
  monto_original?: number | null;
  descuento_porcentaje?: number | null;
  descuento_monto?: number | null;
  items: Array<{ receta_id?: number; nombre: string; cantidad: number; precio_unitario: number; subtotal: number }>;
  metodo_pago?: string;
  notas?: string;
  canal?: string;
}

interface Resumen {
  totalVentas: number;
  cantidadVentas: number;
  promedioVenta: number;
  fechaInicio: string;
  fechaFin: string;
  filtro: string;
}

function getCurrentDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function fmt(n: number) {
  return '$' + n.toLocaleString('es-AR', { maximumFractionDigits: 0 });
}

function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export default function VentasOnlinePage() {
  const [filtro, setFiltro] = useState<'hoy' | 'semana' | 'mes' | 'rango'>('hoy');
  const [fechaInicio, setFechaInicio] = useState(getCurrentDate());
  const [fechaFin, setFechaFin] = useState(getCurrentDate());
  const [metodoPago, setMetodoPago] = useState<string | null>(null);
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [ventasPorMetodo, setVentasPorMetodo] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Venta | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; fecha: string } | null>(null);
  const { validate } = useFormValidation(VentaSchema);

  const loadVentas = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('canal', 'online'); // Filtro por canal online

      if (filtro === 'rango') {
        params.append('fecha_inicio', fechaInicio);
        params.append('fecha_fin', fechaFin);
      } else {
        params.append('filtro', filtro);
      }

      if (metodoPago) {
        params.append('metodo_pago', metodoPago);
      }

      const res = await fetch(`/api/ventas?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        const allVentas = data.ventas || [];

        // Calculate summary by payment method
        const porMetodo: Record<string, number> = {};
        allVentas.forEach((v: Venta) => {
          const metodo = v.metodo_pago || 'Sin especificar';
          porMetodo[metodo] = (porMetodo[metodo] || 0) + v.monto_total;
        });

        setVentasPorMetodo(porMetodo);
        setVentas(allVentas);
        setResumen(data.resumen || null);
      }
    } catch (error) {
      toast.error('Error al cargar ventas online');
    } finally {
      setLoading(false);
    }
  }, [filtro, fechaInicio, fechaFin, metodoPago]);

  useEffect(() => {
    loadVentas();
  }, [loadVentas]);

  async function handleDelete() {
    if (!deleteConfirm) return;

    try {
      const res = await fetch(`/api/ventas?id=${deleteConfirm.id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        toast.success('Venta online eliminada');
        loadVentas();
      } else {
        toast.error('Error al eliminar venta');
      }
    } catch (error) {
      toast.error('Error al eliminar venta');
    } finally {
      setDeleteConfirm(null);
    }
  }

  function handleEditOpen(venta: Venta) {
    setEditing(venta);
    setShowForm(true);
  }

  function handleFormClose() {
    setShowForm(false);
    setEditing(null);
  }

  function handleFormSaved() {
    handleFormClose();
    loadVentas();
    toast.success(editing ? 'Venta online actualizada' : 'Venta online creada');
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Truck className="w-8 h-8 text-emerald-600" />
          <h1 className="text-3xl font-bold text-slate-900">Ventas Online</h1>
        </div>
        <button
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
          className="bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Nueva Venta Online
        </button>
      </div>

      {/* Info Box */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
        <p className="text-sm text-emerald-800">
          <strong>📦 Ventas Online:</strong> Registra pedidos online y entregas. Si es efectivo se registra como ingreso inmediato. Si es pago online, queda como pendiente de cobro.
        </p>
      </div>

      {/* Resumen Cards */}
      {resumen && (
        <ResumenVentas
          totalVentas={resumen.totalVentas}
          cantidadVentas={resumen.cantidadVentas}
          promedioVenta={resumen.promedioVenta}
        />
      )}

      {/* Filtros */}
      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex gap-2">
            {(['hoy', 'semana', 'mes'] as const).map((f) => (
              <button
                key={f}
                onClick={() => {
                  setFiltro(f);
                }}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  filtro === f
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {f === 'hoy' ? 'Hoy' : f === 'semana' ? 'Esta semana' : 'Este mes'}
              </button>
            ))}
          </div>

          {/* Rango personalizado */}
          <div className="flex gap-2 items-center">
            <button
              onClick={() => setFiltro('rango')}
              className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                filtro === 'rango'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Rango
            </button>
            {filtro === 'rango' && (
              <>
                <input
                  type="date"
                  value={fechaInicio}
                  onChange={(e) => setFechaInicio(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-md text-sm"
                />
                <span className="text-slate-600">a</span>
                <input
                  type="date"
                  value={fechaFin}
                  onChange={(e) => setFechaFin(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-md text-sm"
                />
              </>
            )}
          </div>
        </div>
      </div>

      {/* Filtro de Método de Pago y Resumen */}
      <div className="space-y-4">
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setMetodoPago(null)}
            className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
              metodoPago === null
                ? 'bg-blue-500 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Todos
          </button>
          {['Pago Online', 'Efectivo'].map((metodo) => (
            <button
              key={metodo}
              onClick={() => setMetodoPago(metodo)}
              className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                metodoPago === metodo
                  ? 'bg-blue-500 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {metodo}
            </button>
          ))}
        </div>

        {/* Desglose por Método de Pago */}
        {Object.keys(ventasPorMetodo).length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {Object.entries(ventasPorMetodo)
              .sort(([, a], [, b]) => b - a)
              .map(([metodo, total]) => (
                <div
                  key={metodo}
                  className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-4 border border-blue-200"
                >
                  <p className="text-xs font-medium text-blue-600 mb-1">
                    {metodo === 'Pago Online' ? '💳 Pago Online' : '💵 Efectivo'}
                  </p>
                  <p className="text-xl font-bold text-blue-900">
                    ${total.toLocaleString('es-AR')}
                  </p>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Tabla de Ventas Online */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Cargando ventas online...</div>
        ) : ventas.length === 0 ? (
          <EmptyState
            icon={<Truck size={48} />}
            title="Sin ventas online"
            description={`No hay ventas online registradas en el período seleccionado. Crea tu primera venta online haciendo clic en "Nueva Venta Online".`}
            actionLabel="Nueva Venta Online"
            actionOnClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
          />
        ) : (
          <ResponsiveTable>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-left text-slate-600 border-b">
                  <th className="px-4 py-3 font-medium whitespace-nowrap">Hora</th>
                  <th className="px-4 py-3 font-medium">Items</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap">Cantidad</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap">Precio original</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap">Descuento</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap">Total final</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap">Pago</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {ventas.map((v) => (
                  <tr key={v.id} className="border-b hover:bg-slate-50">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-900 font-medium">
                      {formatDateTime(v.fecha_hora)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {v.items.map(i => i.nombre).join(', ')}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {v.items.reduce((sum, i) => sum + i.cantidad, 0)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {fmt(v.monto_original ?? v.monto_total)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {(v.descuento_porcentaje || 0) > 0
                        ? `${v.descuento_porcentaje}% (${fmt(v.descuento_monto || 0)})`
                        : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {fmt(v.monto_total)}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      {v.metodo_pago === 'Pago Online' ? '💳' : v.metodo_pago === 'Efectivo' ? '💵' : '📱'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEditOpen(v)}
                          className="text-blue-600 hover:text-blue-800 transition"
                          title="Editar"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteConfirm({ id: v.id, fecha: v.fecha_venta })}
                          className="text-red-600 hover:text-red-800 transition"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
        )}
      </div>

      {/* Form Modal */}
      {showForm && (
        <VentaForm
          venta={editing}
          onSave={handleFormSaved}
          onCancel={handleFormClose}
          canal="online"
        />
      )}

      {/* Delete Confirmation */}
      {deleteConfirm && (
        <ConfirmDialog
          title="Eliminar venta online"
          message={`¿Estás seguro de que quieres eliminar la venta online del ${deleteConfirm.fecha}?`}
          onConfirm={handleDelete}
          onCancel={() => setDeleteConfirm(null)}
          isDangerous={true}
        />
      )}
    </div>
  );
}
