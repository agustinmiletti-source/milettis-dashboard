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
  precio_bolsa?: number; // Precio original de la bolsa completa
  unidades_rinde?: number;
  bolsas_completas?: number;
  unidades_sueltas?: number;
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
  const [montoEntregado, setMontoEntregado] = useState<number | ''>('');
  const { errors, validate } = useFormValidation(VentaSchema);

  const totalVenta = items.reduce((sum, item) => {
    const unidades_rinde = item.unidades_rinde || 4;
    const precio_bolsa = item.precio_bolsa || item.precio_unitario;
    const bolsas = item.bolsas_completas || 0;
    const sueltas = item.unidades_sueltas || 0;
    const precioUnitarioAutomatico = sueltas > 0 ? Math.round(precio_bolsa / unidades_rinde) : item.precio_unitario;
    const subtotalBolsas = bolsas * precio_bolsa;
    const subtotalSueltas = sueltas * precioUnitarioAutomatico;
    return sum + subtotalBolsas + subtotalSueltas;
  }, 0);
  const vuelto = montoEntregado !== '' ? (montoEntregado as number) - totalVenta : 0;

  useEffect(() => {
    // Load recetas
    fetch('/api/recetas')
      .then(r => r.ok ? r.json() : [])
      .then(data => setRecetas(data.recetas || data || []))
      .catch(() => {});
  }, []);

  const handleAddItem = useCallback((item: { nombre: string; receta_id?: number; precio_unitario: number; unidades_rinde?: number }) => {
    setItems(prev => [...prev, {
      ...item,
      cantidad: 0,
      precio_bolsa: item.precio_unitario, // Guardar el precio original de la bolsa
      bolsas_completas: undefined,
      unidades_sueltas: undefined,
    }]);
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
      items: items.map(item => {
        const unidades_rinde = item.unidades_rinde || 4;
        const precio_bolsa = item.precio_bolsa || item.precio_unitario;
        const bolsas = item.bolsas_completas || 0;
        const sueltas = item.unidades_sueltas || 0;
        const cantidadTotal = (bolsas * unidades_rinde) + sueltas;
        const precioUnitarioAutomatico = sueltas > 0 ? Math.round(precio_bolsa / unidades_rinde) : item.precio_unitario;

        return {
          receta_id: item.receta_id,
          nombre: item.nombre,
          cantidad: cantidadTotal,
          precio_unitario: precioUnitarioAutomatico,
        };
      }),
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
                {items.map((item, idx) => {
                  const unidades_rinde = item.unidades_rinde || 4; // Default 4 si no está definido
                  const precio_bolsa = item.precio_bolsa || item.precio_unitario;
                  const bolsas = typeof item.bolsas_completas === 'number' ? item.bolsas_completas : '';
                  const sueltas = typeof item.unidades_sueltas === 'number' ? item.unidades_sueltas : '';
                  const bolsasNum = typeof bolsas === 'number' ? bolsas : 0;
                  const sueltasNum = typeof sueltas === 'number' ? sueltas : 0;

                  // Si hay unidades sueltas, calcular automáticamente el precio unitario
                  const precioUnitarioAutomatico = sueltasNum > 0 ? Math.round(precio_bolsa / unidades_rinde) : item.precio_unitario;
                  const precioAMostrar = item.precio_unitario !== precioUnitarioAutomatico ? item.precio_unitario : precioUnitarioAutomatico;

                  // Calcular subtotal: bolsas completas + unidades sueltas
                  const subtotalBolsas = bolsasNum * precio_bolsa;
                  const subtotalSueltas = sueltasNum * precioUnitarioAutomatico;
                  const subtotal = subtotalBolsas + subtotalSueltas;

                  const totalUnidades = (bolsasNum * unidades_rinde) + sueltasNum;

                  return (
                    <div key={idx} className="bg-slate-50 p-4 rounded-md border border-slate-200 space-y-3">
                      {/* Nombre y acciones */}
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-slate-900">{item.nombre}</p>
                          <p className="text-xs text-slate-500">Producto original: {unidades_rinde} unidades por bolsa</p>
                        </div>
                        <button
                          onClick={() => removeItem(idx)}
                          className="text-red-500 hover:text-red-700 p-1"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Campos de cantidad */}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-medium text-slate-600 block mb-1">
                            Bolsas Completas
                          </label>
                          <div className="flex gap-1 items-center">
                            <input
                              type="number"
                              value={bolsas}
                              onChange={(e) => updateItem(idx, 'bolsas_completas', e.target.value === '' ? undefined : Math.max(0, parseInt(e.target.value) || 0))}
                              min="0"
                              placeholder="0"
                              className="flex-1 px-2 py-2 border border-slate-300 rounded-md text-sm"
                            />
                            <button
                              onClick={() => updateItem(idx, 'bolsas_completas', bolsasNum + 1)}
                              className="bg-green-500 hover:bg-green-600 text-white px-2 py-2 rounded-md transition-colors"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-medium text-slate-600 block mb-1">
                            Unidades Sueltas
                          </label>
                          <div className="flex gap-1 items-center">
                            <input
                              type="number"
                              value={sueltas}
                              onChange={(e) => updateItem(idx, 'unidades_sueltas', e.target.value === '' ? undefined : Math.max(0, parseInt(e.target.value) || 0))}
                              min="0"
                              placeholder="0"
                              className="flex-1 px-2 py-2 border border-slate-300 rounded-md text-sm"
                            />
                            <button
                              onClick={() => updateItem(idx, 'unidades_sueltas', sueltasNum + 1)}
                              className="bg-green-500 hover:bg-green-600 text-white px-2 py-2 rounded-md transition-colors"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Precio editable */}
                      <div>
                        <label className="text-xs font-medium text-slate-600 block mb-1">
                          {sueltasNum > 0
                            ? `Precio por Unidad (autocalculado: $${precioUnitarioAutomatico}, editable)`
                            : 'Precio por Bolsa (editable)'}
                        </label>
                        <input
                          type="number"
                          value={sueltasNum > 0 ? precioUnitarioAutomatico : item.precio_unitario}
                          onChange={(e) => updateItem(idx, 'precio_unitario', parseInt(e.target.value) || 0)}
                          className="w-full px-3 py-2 border border-blue-300 rounded-md text-sm font-medium bg-blue-50"
                        />
                      </div>

                      {/* Resumen */}
                      <div className="pt-2 border-t border-slate-200">
                        <div className="text-xs text-slate-600 space-y-1 mb-2">
                          {bolsasNum > 0 && (
                            <div className="flex justify-between">
                              <span>{bolsasNum} bolsa{bolsasNum !== 1 ? 's' : ''} × ${precio_bolsa}</span>
                              <span>${(subtotalBolsas).toLocaleString('es-AR')}</span>
                            </div>
                          )}
                          {sueltasNum > 0 && (
                            <div className="flex justify-between">
                              <span>{sueltasNum} unidad{sueltasNum !== 1 ? 'es' : ''} × ${precioUnitarioAutomatico}</span>
                              <span>${(subtotalSueltas).toLocaleString('es-AR')}</span>
                            </div>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold text-slate-900">
                            ${subtotal.toLocaleString('es-AR')}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Total */}
                <div className="flex justify-end pt-3 border-t border-slate-200">
                  <div className="text-right">
                    <p className="text-sm text-slate-600">Total</p>
                    <p className="text-2xl font-bold text-orange-600">
                      ${items
                        .reduce((sum, item) => {
                          const unidades_rinde = item.unidades_rinde || 4;
                          const precio_bolsa = item.precio_bolsa || item.precio_unitario;
                          const bolsas = item.bolsas_completas || 0;
                          const sueltas = item.unidades_sueltas || 0;
                          const precioUnitarioAutomatico = sueltas > 0 ? Math.round(precio_bolsa / unidades_rinde) : item.precio_unitario;
                          const subtotalBolsas = bolsas * precio_bolsa;
                          const subtotalSueltas = sueltas * precioUnitarioAutomatico;
                          return sum + subtotalBolsas + subtotalSueltas;
                        }, 0)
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
              onChange={(e) => {
                setMetodoPago((e.target.value as any) || undefined);
                setMontoEntregado('');
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-md"
            >
              <option value="">-- No especificado --</option>
              <option value="efectivo">💵 Efectivo</option>
              <option value="tarjeta">💳 Tarjeta</option>
              <option value="transferencia">📱 Transferencia</option>
            </select>
          </div>

          {/* Cálculo de Vuelto - Solo si es Efectivo */}
          {metodo_pago === 'efectivo' && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-4">
              <h3 className="font-semibold text-blue-900">💵 Cálculo de Vuelto</h3>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Monto que entrega el cliente
                </label>
                <input
                  type="number"
                  value={montoEntregado}
                  onChange={(e) => setMontoEntregado(e.target.value ? parseInt(e.target.value) : '')}
                  placeholder="Ingresa el monto entregado"
                  min="0"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md text-lg"
                />
              </div>

              {/* Resumen de Dinero */}
              {montoEntregado !== '' && (
                <div className="bg-white rounded-lg p-4 space-y-2 border border-blue-100">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-600">Total de la venta:</span>
                    <span className="font-semibold">${totalVenta.toLocaleString('es-AR')}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-600">Monto entregado:</span>
                    <span className="font-semibold text-blue-600">${(montoEntregado as number).toLocaleString('es-AR')}</span>
                  </div>
                  <div className="border-t border-blue-100 pt-2 flex justify-between">
                    <span className="text-sm font-medium text-slate-900">Vuelto a entregar:</span>
                    <span className={`text-2xl font-bold ${vuelto >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      ${vuelto.toLocaleString('es-AR')}
                    </span>
                  </div>
                  {vuelto < 0 && (
                    <p className="text-xs text-red-600 text-center mt-2">
                      ⚠️ Dinero insuficiente ({Math.abs(vuelto).toLocaleString('es-AR')} falta)
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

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
