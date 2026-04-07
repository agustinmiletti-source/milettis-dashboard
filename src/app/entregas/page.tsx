'use client';

import { useState, useEffect } from 'react';
import { Plus, Trash2, Package } from 'lucide-react';
import { toast } from 'sonner';

interface Item {
  receta_id?: number;
  nombre: string;
  cantidad: string | number;
  precio_unitario: string | number;
  subtotal?: number;
}

interface VentaPendiente {
  id: number;
  cliente_nombre?: string;
  cliente_telefono?: string;
  fecha_venta: string;
  fecha_hora: string;
  items: Item[];
  monto_total: number;
  tipo: string;
  notas?: string;
  created_at: string;
}

export default function EntregasPage() {
  const [entregas, setEntregas] = useState<VentaPendiente[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    fecha_venta: new Date().toISOString().split('T')[0],
    cliente_nombre: '',
    cliente_telefono: '',
    items: [{ nombre: '', cantidad: '', precio_unitario: '' }],
    tipo: 'delivery',
    notas: '',
  });
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  useEffect(() => {
    loadEntregas();
  }, []);

  const loadEntregas = async () => {
    try {
      const res = await fetch('/api/ventas-pendientes');
      const data = await res.json();
      setEntregas(data.ventas || []);
    } catch (error) {
      console.error('Error loading entregas:', error);
      toast.error('Error al cargar entregas');
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { nombre: '', cantidad: '', precio_unitario: '' }],
    });
  };

  const handleRemoveItem = (index: number) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: newItems });
  };

  const handleItemChange = (index: number, field: string, value: any) => {
    const newItems = [...formData.items];
    if (field === 'nombre') {
      newItems[index] = { ...newItems[index], [field]: value };
    } else {
      // Para cantidad y precio, permitir vacío o números
      newItems[index] = { ...newItems[index], [field]: value === '' ? '' : parseFloat(value) || '' };
    }
    setFormData({ ...formData, items: newItems });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.items.some(i => {
      const cantidad = typeof i.cantidad === 'string' ? parseFloat(i.cantidad) : i.cantidad;
      const precio = typeof i.precio_unitario === 'string' ? parseFloat(i.precio_unitario) : i.precio_unitario;
      return !i.nombre || isNaN(cantidad) || isNaN(precio) || cantidad <= 0 || precio <= 0;
    })) {
      toast.error('Completa todos los items');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/ventas-pendientes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error || 'Error al crear entrega');
        return;
      }

      toast.success('Entrega registrada (stock deducido)');
      setShowForm(false);
      setFormData({
        fecha_venta: new Date().toISOString().split('T')[0],
        cliente_nombre: '',
        cliente_telefono: '',
        items: [{ nombre: '', cantidad: '', precio_unitario: '' }],
        tipo: 'delivery',
        notas: '',
      });
      loadEntregas();
    } catch (error) {
      toast.error('Error al crear entrega');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`/api/ventas-pendientes/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      toast.success('Entrega cancelada y stock restaurado');
      setDeleteConfirm(null);
      loadEntregas();
    } catch {
      toast.error('Error al cancelar entrega');
    }
  };

  const totalMontoPendiente = entregas.reduce((sum, e) => sum + e.monto_total, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Entregas Pendientes</h1>
          <p className="text-slate-600">Registra entregas sin ingreso de dinero</p>
        </div>
        <Package className="w-10 h-10 text-orange-500" />
      </div>

      {/* Resumen Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-slate-200 p-4">
          <p className="text-sm text-slate-600">Entregas Pendientes</p>
          <p className="text-2xl font-bold text-slate-900">{entregas.length}</p>
        </div>
        <div className="bg-orange-50 rounded-lg border border-orange-200 p-4">
          <p className="text-sm text-orange-700">Monto Total Pendiente</p>
          <p className="text-2xl font-bold text-orange-900">${totalMontoPendiente.toLocaleString()}</p>
        </div>
        <div className="bg-blue-50 rounded-lg border border-blue-200 p-4">
          <p className="text-sm text-blue-700">Promedio por Entrega</p>
          <p className="text-2xl font-bold text-blue-900">
            ${entregas.length > 0 ? Math.round(totalMontoPendiente / entregas.length).toLocaleString() : 0}
          </p>
        </div>
      </div>

      {/* Nueva Entrega Form */}
      {showForm && (
        <div className="bg-white rounded-lg border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Nueva Entrega</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Fecha</label>
                <input
                  type="date"
                  value={formData.fecha_venta}
                  onChange={(e) => setFormData({ ...formData, fecha_venta: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tipo</label>
                <select
                  value={formData.tipo}
                  onChange={(e) => setFormData({ ...formData, tipo: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                >
                  <option value="delivery">Delivery</option>
                  <option value="reserva">Reserva</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Cliente</label>
                <input
                  type="text"
                  value={formData.cliente_nombre}
                  onChange={(e) => setFormData({ ...formData, cliente_nombre: e.target.value })}
                  placeholder="Nombre del cliente (opcional)"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Teléfono</label>
                <input
                  type="tel"
                  value={formData.cliente_telefono}
                  onChange={(e) => setFormData({ ...formData, cliente_telefono: e.target.value })}
                  placeholder="Teléfono (opcional)"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>
            </div>

            {/* Items */}
            <div className="space-y-3">
              <label className="block text-sm font-medium text-slate-700">Items</label>
              {formData.items.map((item, idx) => (
                <div key={idx} className="flex gap-2 items-end">
                  <input
                    type="text"
                    value={item.nombre}
                    onChange={(e) => handleItemChange(idx, 'nombre', e.target.value)}
                    placeholder="Producto"
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-md text-sm"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={item.cantidad}
                    onChange={(e) => handleItemChange(idx, 'cantidad', e.target.value)}
                    placeholder="Cant"
                    className="w-16 px-3 py-2 border border-slate-300 rounded-md text-sm"
                  />
                  <input
                    type="number"
                    value={item.precio_unitario}
                    onChange={(e) => handleItemChange(idx, 'precio_unitario', e.target.value)}
                    placeholder="Precio"
                    className="w-24 px-3 py-2 border border-slate-300 rounded-md text-sm"
                  />
                  <span className="px-3 py-2 bg-slate-100 rounded-md text-sm font-medium min-w-24">
                    ${(typeof item.cantidad === 'number' && typeof item.precio_unitario === 'number'
                      ? (item.cantidad * item.precio_unitario).toLocaleString()
                      : '0')}
                  </span>
                  {formData.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={handleAddItem}
                className="text-orange-600 font-medium text-sm flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Agregar item
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Notas</label>
              <textarea
                value={formData.notas}
                onChange={(e) => setFormData({ ...formData, notas: e.target.value })}
                placeholder="Observaciones opcionales"
                rows={2}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>

            <div className="flex justify-between items-center pt-4 border-t">
              <div className="text-lg font-bold">
                Total: ${formData.items.reduce((sum, i) => {
                  const cant = typeof i.cantidad === 'number' ? i.cantidad : 0;
                  const precio = typeof i.precio_unitario === 'number' ? i.precio_unitario : 0;
                  return sum + (cant * precio);
                }, 0).toLocaleString()}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 border border-slate-300 rounded-md text-slate-700 font-medium hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-orange-500 text-white rounded-md font-medium hover:bg-orange-600 disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : 'Registrar Entrega'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Nueva Entrega Button */}
      {!showForm && (
        <button
          onClick={() => setShowForm(true)}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-orange-500 text-white rounded-lg font-medium hover:bg-orange-600"
        >
          <Plus className="w-5 h-5" /> Nueva Entrega
        </button>
      )}

      {/* Entregas List */}
      {loading ? (
        <div className="text-center text-slate-600">Cargando entregas...</div>
      ) : entregas.length === 0 ? (
        <div className="text-center text-slate-500 py-8">No hay entregas pendientes</div>
      ) : (
        <div className="space-y-3">
          {entregas.map((entrega) => (
            <div
              key={entrega.id}
              className="bg-white rounded-lg border border-slate-200 p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-slate-900">
                      {entrega.cliente_nombre || 'Sin cliente'}
                    </h3>
                    <span className="text-xs bg-slate-100 px-2 py-1 rounded text-slate-600">
                      {entrega.tipo === 'delivery' ? '🚚' : '📦'} {entrega.tipo}
                    </span>
                  </div>
                  {entrega.cliente_telefono && (
                    <p className="text-sm text-slate-600">📞 {entrega.cliente_telefono}</p>
                  )}
                  <p className="text-sm text-slate-600">
                    {new Date(entrega.fecha_venta).toLocaleDateString('es-AR')} • {entrega.items.length} items
                  </p>
                  {entrega.notas && <p className="text-sm text-slate-500 italic mt-1">📝 {entrega.notas}</p>}
                </div>

                <div className="text-right">
                  <p className="text-lg font-bold text-slate-900">${entrega.monto_total.toLocaleString()}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(entrega.fecha_hora).toLocaleTimeString('es-AR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </div>

              {/* Items List */}
              <div className="mt-3 pt-3 border-t border-slate-100 space-y-1">
                {entrega.items.map((item, idx) => {
                  const cant = typeof item.cantidad === 'number' ? item.cantidad : parseFloat(item.cantidad as string);
                  const precio = typeof item.precio_unitario === 'number' ? item.precio_unitario : parseFloat(item.precio_unitario as string);
                  const subtotal = isNaN(cant) || isNaN(precio) ? 0 : (cant * precio);
                  return (
                    <p key={idx} className="text-sm text-slate-600">
                      • {item.nombre} x{item.cantidad} = ${subtotal.toLocaleString()}
                    </p>
                  );
                })}
              </div>

              {/* Delete Button */}
              <div className="mt-3 pt-3 border-t border-slate-100">
                {deleteConfirm === entrega.id ? (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleDelete(entrega.id)}
                      className="text-sm px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600"
                    >
                      Confirmar cancelación
                    </button>
                    <button
                      onClick={() => setDeleteConfirm(null)}
                      className="text-sm px-3 py-1 bg-slate-200 text-slate-700 rounded hover:bg-slate-300"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setDeleteConfirm(entrega.id)}
                    className="text-sm text-red-600 hover:text-red-700 font-medium flex items-center gap-1"
                  >
                    <Trash2 className="w-4 h-4" /> Cancelar entrega
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
