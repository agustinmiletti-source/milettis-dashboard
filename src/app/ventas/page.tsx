'use client';
import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, ShoppingCart, TrendingUp, DollarSign } from 'lucide-react';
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
  const [filtro, setFiltro] = useState<'hoy' | 'semana' | 'mes' | 'rango'>('hoy');
  const [fechaInicio, setFechaInicio] = useState(getCurrentDate());
  const [fechaFin, setFechaFin] = useState(getCurrentDate());
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Venta | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; fecha: string } | null>(null);
  const { validate } = useFormValidation(VentaSchema);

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

      const res = await fetch(`/api/ventas?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setVentas(data.ventas || []);
        setResumen(data.resumen || null);
      }
    } catch (error) {
      toast.error('Error al cargar ventas');
    } finally {
      setLoading(false);
    }
  }, [filtro, fechaInicio, fechaFin]);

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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingCart className="w-8 h-8 text-orange-500" />
          <h1 className="text-3xl font-bold text-slate-900">Ventas</h1>
        </div>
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
          <ResponsiveTable
            columns={['Hora', 'Items', 'Cantidad', 'Total', 'Método Pago', 'Acciones']}
            rows={ventas.map((v) => ({
              id: v.id,
              cells: [
                formatDateTime(v.fecha_hora),
                v.items.map(i => i.nombre).join(', '),
                v.items.reduce((sum, i) => sum + i.cantidad, 0).toString(),
                fmt(v.monto_total),
                v.metodo_pago ? (v.metodo_pago === 'efectivo' ? '💵' : v.metodo_pago === 'tarjeta' ? '💳' : '📱') : '-',
                '',
              ],
              actions: [
                {
                  label: 'Editar',
                  icon: Pencil,
                  onClick: () => handleEditOpen(v),
                },
                {
                  label: 'Eliminar',
                  icon: Trash2,
                  onClick: () => setDeleteConfirm({ id: v.id, fecha: v.fecha_venta }),
                  variant: 'destructive',
                },
              ],
            }))}
          />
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
    </div>
  );
}
