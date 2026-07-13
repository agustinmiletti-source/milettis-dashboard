'use client';
import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, ShoppingCart, TrendingUp, DollarSign, Printer, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { VentaSchema } from '@/lib/validation';
import { useFormValidation } from '@/hooks/useFormValidation';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ResponsiveTable } from '@/components/ResponsiveTable';
import { EmptyState } from '@/components/EmptyState';
import { VentaForm } from '@/components/VentaForm';
import { ResumenVentas } from '@/components/ResumenVentas';
import { printTicketHTML } from '@/lib/print-ticket';
import { generarComprobanteHTML } from '@/lib/ticket-generator';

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

export default function VentasPage() {
  const router = useRouter();
  const [tab, setTab] = useState<'mostrador' | 'mesas'>('mostrador');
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
  const [negocioNombre, setNegocioNombre] = useState('Milettis');
  const { validate } = useFormValidation(VentaSchema);

  useEffect(() => {
    fetch('/api/negocio')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.nombre) setNegocioNombre(d.nombre); })
      .catch(() => {});
  }, []);

  function reimprimirTicket(v: Venta) {
    printTicketHTML(generarComprobanteHTML({
      items: v.items.map(i => ({
        nombre: i.nombre,
        cantidad: i.cantidad,
        precio_unitario: i.precio_unitario,
        subtotal: i.subtotal ?? i.cantidad * i.precio_unitario,
      })),
      total: v.monto_total,
      negocio: negocioNombre,
      subtitulo: 'Mostrador',
      metodoPago: v.metodo_pago,
      descuento: v.descuento_monto || 0,
    }));
  }

  const loadVentas = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();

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
      toast.error('Error al cargar ventas');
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
        toast.success('Venta eliminada');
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
    toast.success(editing ? 'Venta actualizada' : 'Venta creada');
  }

  useEffect(() => {
    if (tab === 'mesas') {
      router.push('/mesas');
    }
  }, [tab, router]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingCart className="w-8 h-8 text-orange-500" />
          <h1 className="text-3xl font-bold text-slate-900">Ventas</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => router.push('/importar')}
            className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <Upload className="w-4 h-4" />
            Importar pedidos
          </button>
          <button
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
            className="bg-orange-500 text-white px-4 py-2 rounded-lg hover:bg-orange-600 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Nueva Venta
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200">
        <div className="flex gap-4">
          <button
            onClick={() => setTab('mostrador')}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              tab === 'mostrador'
                ? 'border-orange-500 text-orange-500'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Mostrador
          </button>
          <button
            onClick={() => setTab('mesas')}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              tab === 'mesas'
                ? 'border-orange-500 text-orange-500'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Mesas
          </button>
        </div>
      </div>

      {tab === 'mostrador' && (
        <>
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
                    ? 'bg-orange-500 text-white'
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
                  ? 'bg-orange-500 text-white'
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
          {['Efectivo', 'Transferencia', 'QR', 'Tarjeta de Debito', 'Tarjeta de Credito'].map((metodo) => (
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            {Object.entries(ventasPorMetodo)
              .sort(([, a], [, b]) => b - a)
              .map(([metodo, total]) => (
                <div
                  key={metodo}
                  className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-4 border border-blue-200"
                >
                  <p className="text-xs font-medium text-blue-600 mb-1">{metodo}</p>
                  <p className="text-xl font-bold text-blue-900">
                    ${total.toLocaleString('es-AR')}
                  </p>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Tabla de Ventas */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Cargando ventas...</div>
        ) : ventas.length === 0 ? (
          <EmptyState
            icon={<ShoppingCart size={48} />}
            title="Sin ventas"
            description={`No hay ventas registradas en el período seleccionado. Crea tu primera venta haciendo clic en "Nueva Venta".`}
            actionLabel="Nueva Venta"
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
                      {v.metodo_pago ? (
                        v.metodo_pago === 'efectivo' ? '💵' : v.metodo_pago === 'tarjeta' ? '💳' : '📱'
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex gap-2">
                        <button
                          onClick={() => reimprimirTicket(v)}
                          className="text-slate-600 hover:text-slate-900 transition"
                          title="Reimprimir ticket"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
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
        />
      )}

      {/* Delete Confirmation */}
      {deleteConfirm && (
        <ConfirmDialog
          title="Eliminar venta"
          message={`¿Estás seguro de que quieres eliminar la venta del ${deleteConfirm.fecha}?`}
          onConfirm={handleDelete}
          onCancel={() => setDeleteConfirm(null)}
          isDangerous={true}
        />
      )}
        </>
      )}
    </div>
  );
}
