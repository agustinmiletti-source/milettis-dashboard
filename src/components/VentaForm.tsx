'use client';
import { useState, useEffect, useCallback } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { VentaSchema } from '@/lib/validation';
import { useFormValidation } from '@/hooks/useFormValidation';
import { SelectorProductos } from '@/components/SelectorProductos';

interface Receta {
  id: number;
  nombre: string;
  precio_venta: number;
}

interface VentaItem {
  receta_id?: number;
  nombre: string;
  cantidad: number;
  precio_unitario: number;
}

interface Venta {
  id: number;
  fecha_venta: string;
  items: VentaItem[];
  metodo_pago?: string;
  notas?: string;
}

interface VentaFormProps {
  venta?: Venta | null;
  onSave: () => void;
  onCancel: () => void;
}

function getCurrentDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function VentaForm({ venta, onSave, onCancel }: VentaFormProps) {
  const [recetas, setRecetas] = useState<Receta[]>([]);
  const [fecha_venta, setFechaVenta] = useState(venta?.fecha_venta || getCurrentDate());
  const [items, setItems] = useState<VentaItem[]>(venta?.items || []);
  const [metodo_pago, setMetodoPago] = useState<'efectivo' | 'tarjeta' | 'transferencia' | undefined>(
    (venta?.metodo_pago as any) || undefined
  );
  const [notas, setNotas] = useState(venta?.notas || '');
  const [saving, setSaving] = useState(false);
  const { errors, validate } = useFormValidation(VentaSchema);

  useEffect(() => {
    // Load recetas
    fetch('/api/recetas')
      .then(r => r.ok ? r.json() : [])
      .then(data => setRecetas(data.recetas || data || []))
      .catch(() => {});
  }, []);

  const handleAddItem = useCallback((item: { nombre: string; receta_id?: number; precio_unitario: number }) => {
    setItems(prev => [...prev, { ...item, cantidad: 1 }]);
  }, []);

  const updateItem = (index: number, field: keyof VentaItem, value: any) => {
    setItems(prev => {
      const newItems = [...prev];
      newItems[index] = { ...newItems[index], [field]: value };
      return newItems;
    });
  };

  const removeItem = (index: number) => {
    setItems(prev => prev.filter((_, i) => i !== index));
  };

  async function handleSave() {
    if (items.length === 0) {
      toast.error('Agrega al menos un item');
      return;
    }

    const payload = {
      fecha_venta,
      items: items.map(item => ({
        receta_id: item.receta_id,
        nombre: item.nombre,
        cantidad: item.cantidad,
        precio_unitario: item.precio_unitario,
      })),
      metodo_pago,
      notas: notas || undefined,
    };

    if (!validate(payload)) return;

    setSaving(true);
    try {
      const isEdit = !!venta;
      const res = await fetch(isEdit ? `/api/ventas?id=${venta!.id}` : '/api/ventas', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        if (data.fieldErrors) {
          Object.entries(data.fieldErrors).forEach(([field, msg]) => {
            toast.error(`${field}: ${msg}`);
          });
        } else {
          toast.error(data.error || 'Error al guardar venta');
        }
        return;
      }

      onSave();
    } catch (error) {
      toast.error('Error al guardar venta');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200 sticky top-0 bg-white">
          <h2 className="text-xl font-bold">{venta ? 'Editar Venta' : 'Nueva Venta'}</h2>
          <button
            onClick={onCancel}
            className="text-slate-500 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {/* Fecha */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Fecha de Venta
            </label>
            <input
              type="date"
              value={fecha_venta}
              onChange={(e) => setFechaVenta(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md"
            />
            {errors.fecha_venta && <p className="text-red-500 text-sm mt-1">{errors.fecha_venta}</p>}
          </div>

          {/* Items Section */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-3">
              Items de la Venta
            </label>

            <SelectorProductos recetas={recetas} onSelectProduct={handleAddItem} />

            {/* Items List */}
            {items.length > 0 && (
              <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
                {items.map((item, idx) => (
                  <div key={idx} className="flex gap-2 items-end bg-slate-50 p-3 rounded-md">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-900">{item.nombre}</p>
                      <p className="text-xs text-slate-500">${item.precio_unitario}</p>
                    </div>
                    <input
                      type="number"
                      value={item.cantidad}
                      onChange={(e) => updateItem(idx, 'cantidad', parseInt(e.target.value) || 1)}
                      min="1"
                      className="w-16 px-2 py-2 border border-slate-300 rounded-md text-sm"
                      placeholder="Cant."
                    />
                    <div className="text-right min-w-[60px]">
                      <p className="text-sm font-semibold text-slate-900">
                        ${(item.cantidad * item.precio_unitario).toLocaleString('es-AR')}
                      </p>
                    </div>
                    <button
                      onClick={() => removeItem(idx)}
                      className="text-red-500 hover:text-red-700 p-2"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                {/* Total */}
                <div className="flex justify-end pt-3 border-t border-slate-200">
                  <div className="text-right">
                    <p className="text-sm text-slate-600">Total</p>
                    <p className="text-2xl font-bold text-orange-600">
                      ${items
                        .reduce((sum, item) => sum + item.cantidad * item.precio_unitario, 0)
                        .toLocaleString('es-AR')}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {errors.items && <p className="text-red-500 text-sm mt-2">{errors.items}</p>}
          </div>

          {/* Método de Pago */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Método de Pago (Opcional)
            </label>
            <select
              value={metodo_pago || ''}
              onChange={(e) => setMetodoPago((e.target.value as any) || undefined)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md"
            >
              <option value="">-- No especificado --</option>
              <option value="efectivo">💵 Efectivo</option>
              <option value="tarjeta">💳 Tarjeta</option>
              <option value="transferencia">📱 Transferencia</option>
            </select>
          </div>

          {/* Notas */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Notas (Opcional)
            </label>
            <textarea
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-slate-300 rounded-md"
              placeholder="Ej: Cliente frecuente, descuento..."
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-3 p-6 border-t border-slate-200 bg-slate-50">
          <button
            onClick={onCancel}
            className="flex-1 px-4 py-2 border border-slate-300 rounded-md text-slate-700 font-medium hover:bg-slate-100"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 px-4 py-2 bg-orange-500 text-white rounded-md font-medium hover:bg-orange-600 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : venta ? 'Actualizar' : 'Crear Venta'}
          </button>
        </div>
      </div>
    </div>
  );
}
