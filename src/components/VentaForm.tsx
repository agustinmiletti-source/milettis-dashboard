'use client';
import { useState, useEffect, useCallback } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { VentaSchema } from '@/lib/validation';
import { useFormValidation } from '@/hooks/useFormValidation';
import { SelectorProductos } from '@/components/SelectorProductos';
import { printTicketHTML } from '@/lib/print-ticket';
import { generarComprobanteHTML } from '@/lib/ticket-generator';

interface Receta {
  id: number;
  nombre: string;
  precio_venta: number;
  mostrar_en_ventas?: boolean;
}

interface VentaItem {
  receta_id?: number;
  nombre: string;
  cantidad: number;
  precio_unitario: number;
  descripcion?: string; // Para detallar composición (ej: viandas)
}

interface Venta {
  id: number;
  fecha_venta: string;
  items: VentaItem[];
  descuento_porcentaje?: number | null;
  descuento_monto?: number | null;
  monto_original?: number | null;
  monto_total?: number | null;
  metodo_pago?: string;
  notas?: string;
}

interface VentaFormProps {
  venta?: Venta | null;
  onSave: () => void;
  onCancel: () => void;
  canal?: 'local' | 'online' | 'delivery';
}

function getCurrentDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function roundCurrency(value: number) {
  return Math.round(value);
}

export function VentaForm({ venta, onSave, onCancel, canal = 'local' }: VentaFormProps) {
  const [recetas, setRecetas] = useState<Receta[]>([]);
  const [fecha_venta, setFechaVenta] = useState(venta?.fecha_venta || getCurrentDate());
  const [items, setItems] = useState<VentaItem[]>(venta?.items || []);
  const [metodo_pago, setMetodoPago] = useState<'Efectivo' | 'Transferencia' | 'QR' | 'Tarjeta de Debito' | 'Tarjeta de Credito' | undefined>(
    (venta?.metodo_pago as any) || undefined
  );
  const [descuentoPorcentaje, setDescuentoPorcentaje] = useState<number | ''>(
    venta?.descuento_porcentaje ? Number(venta.descuento_porcentaje) : ''
  );
  const [notas, setNotas] = useState(venta?.notas || '');
  const [saving, setSaving] = useState(false);
  const [montoEntregado, setMontoEntregado] = useState<number | ''>('');
  const [negocioNombre, setNegocioNombre] = useState('Milettis');
  const [imprimirTicket, setImprimirTicket] = useState(true);
  const { errors, validate } = useFormValidation(VentaSchema);

  const totalVenta = items.reduce((sum, item) => sum + item.cantidad * item.precio_unitario, 0);
  const descuentoAplicado = descuentoPorcentaje === '' ? 0 : descuentoPorcentaje;
  const descuentoMonto = roundCurrency(totalVenta * descuentoAplicado / 100);
  const totalFinal = Math.max(0, roundCurrency(totalVenta - descuentoMonto));
  const vuelto = montoEntregado !== '' ? (montoEntregado as number) - totalFinal : 0;

  useEffect(() => {
    // Load recetas
    fetch('/api/recetas')
      .then(r => r.ok ? r.json() : [])
      .then(data => setRecetas((data.recetas || data || []).filter((r: Receta) => r.mostrar_en_ventas !== false)))
      .catch(() => {});
    // Nombre del negocio para el encabezado del ticket
    fetch('/api/negocio')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.nombre) setNegocioNombre(d.nombre); })
      .catch(() => {});
  }, []);

  const handleAddItem = useCallback((item: { nombre: string; receta_id?: number; precio_unitario: number; cantidad?: number }) => {
    setItems(prev => [...prev, { nombre: item.nombre, receta_id: item.receta_id, precio_unitario: item.precio_unitario, cantidad: item.cantidad && item.cantidad > 0 ? item.cantidad : 1 }]);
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
    if (!metodo_pago) {
      toast.error('Indicá el medio de pago antes de cerrar la venta');
      return;
    }

    const payload = {
      fecha_venta,
      items: items.map(item => ({
        receta_id: item.receta_id,
        nombre: item.nombre,
        cantidad: item.cantidad,
        precio_unitario: item.precio_unitario,
        descripcion: item.descripcion || undefined,
      })),
      descuento_porcentaje: descuentoAplicado,
      metodo_pago,
      notas: notas || undefined,
      canal,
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

      // Al crear una venta, imprimir el ticket para el cliente (browser print → 3nstar)
      if (!isEdit && imprimirTicket) {
        try {
          printTicketHTML(generarComprobanteHTML({
            items: items.map(it => ({
              nombre: it.nombre,
              cantidad: it.cantidad,
              precio_unitario: it.precio_unitario,
              subtotal: it.cantidad * it.precio_unitario,
            })),
            total: totalFinal,
            negocio: negocioNombre,
            subtitulo: canal === 'online' ? 'Pedido online' : 'Mostrador',
            metodoPago: metodo_pago,
            descuento: descuentoMonto,
          }));
        } catch {
          // No bloquear la venta si la impresión falla
        }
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
                  <div key={idx} className="bg-slate-50 p-3 rounded-md border border-slate-200 space-y-2">
                    {/* Nombre y precio editable */}
                    <div className="flex gap-2 items-start justify-between">
                      <div className="flex-1">
                        <p className="text-sm font-medium text-slate-900">{item.nombre}</p>
                        <div className="flex gap-2 items-center mt-1">
                          <label className="text-xs text-slate-500">Precio:</label>
                          <input
                            type="number"
                            value={item.precio_unitario || ''}
                            onChange={(e) => updateItem(idx, 'precio_unitario', e.target.value === '' ? 0 : parseInt(e.target.value) || 0)}
                            min="0"
                            className="w-24 px-2 py-1 border border-slate-300 rounded-md text-sm text-slate-700"
                            placeholder="Precio"
                          />
                        </div>
                      </div>
                      <button
                        onClick={() => removeItem(idx)}
                        className="text-red-500 hover:text-red-700 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Campo de descripción (para viandas, etc) */}
                    <input
                      type="text"
                      value={item.descripcion || ''}
                      onChange={(e) => updateItem(idx, 'descripcion', e.target.value)}
                      placeholder="Ej: Milanesa napolitana con papas y ensalada"
                      className="w-full px-2 py-1 border border-slate-300 rounded-md text-sm text-slate-600"
                    />

                    {/* Cantidad y total */}
                    <div className="flex gap-2 items-center justify-between">
                      <div className="flex gap-1 items-center">
                        <input
                          type="number"
                          value={item.cantidad}
                          onChange={(e) => updateItem(idx, 'cantidad', parseInt(e.target.value) || 1)}
                          min="1"
                          className="w-16 px-2 py-2 border border-slate-300 rounded-md text-sm"
                          placeholder="Cant."
                        />
                        <button
                          onClick={() => updateItem(idx, 'cantidad', item.cantidad + 1)}
                          className="bg-green-500 hover:bg-green-600 text-white px-2 py-2 rounded-md transition-colors"
                          title="Agregar 1 unidad"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-slate-900">
                          ${(item.cantidad * item.precio_unitario).toLocaleString('es-AR')}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Total */}
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Descuento %
                    </label>
                    <input
                      type="number"
                      value={descuentoPorcentaje}
                      onChange={(e) => {
                        if (e.target.value === '') {
                          setDescuentoPorcentaje('');
                          return;
                        }

                        const value = Number(e.target.value);
                        setDescuentoPorcentaje(Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : '');
                      }}
                      min="0"
                      max="100"
                      step="0.01"
                      placeholder="Ej: 15"
                      className="w-full px-3 py-2 border border-slate-300 rounded-md"
                    />
                    {errors.descuento_porcentaje && <p className="text-red-500 text-sm mt-1">{errors.descuento_porcentaje}</p>}
                  </div>

                  <div className="bg-orange-50 border border-orange-100 rounded-lg p-4 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-600">Precio original</span>
                      <span className="font-semibold text-slate-900">${totalVenta.toLocaleString('es-AR')}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-600">Descuento aplicado ({descuentoAplicado}%)</span>
                      <span className="font-semibold text-orange-700">-${descuentoMonto.toLocaleString('es-AR')}</span>
                    </div>
                    <div className="border-t border-orange-100 pt-2 flex justify-between">
                      <span className="text-sm font-medium text-slate-900">Total final</span>
                      <span className="text-2xl font-bold text-orange-600">${totalFinal.toLocaleString('es-AR')}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {errors.items && <p className="text-red-500 text-sm mt-2">{errors.items}</p>}
          </div>

          {/* Método de Pago */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Método de Pago <span className="text-red-500">(obligatorio)</span>
            </label>
            {canal === 'online' ? (
              // Online: Solo 2 métodos
              <select
                value={metodo_pago || ''}
                onChange={(e) => {
                  setMetodoPago((e.target.value as any) || undefined);
                  setMontoEntregado('');
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              >
                <option value="">-- Seleccionar método --</option>
                <option value="Pago Online">💳 Pago Online</option>
                <option value="Efectivo">💵 Efectivo</option>
              </select>
            ) : (
              // Local: 5 métodos
              <select
                value={metodo_pago || ''}
                onChange={(e) => {
                  setMetodoPago((e.target.value as any) || undefined);
                  setMontoEntregado('');
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              >
                <option value="">-- No especificado --</option>
                <option value="Efectivo">💵 Efectivo</option>
                <option value="Transferencia">📱 Transferencia</option>
                <option value="QR">📲 QR</option>
                <option value="Tarjeta de Debito">💳 Tarjeta de Débito</option>
                <option value="Tarjeta de Credito">💳 Tarjeta de Crédito</option>
              </select>
            )}
          </div>

          {/* Info Box para Ventas Online */}
          {canal === 'online' && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
              <p className="text-sm text-emerald-800">
                <strong>ℹ️ Métodos de pago:</strong>
              </p>
              <ul className="text-sm text-emerald-700 mt-2 space-y-1 ml-4">
                <li>💳 <strong>Pago Online:</strong> Se registra como ingreso pendiente de verificación</li>
                <li>💵 <strong>Efectivo:</strong> Se registra como ingreso inmediato</li>
              </ul>
            </div>
          )}

          {/* Cálculo de Vuelto - Solo si es Efectivo */}
          {metodo_pago === 'Efectivo' && (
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
                    <span className="font-semibold">${totalFinal.toLocaleString('es-AR')}</span>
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
        <div className="p-6 border-t border-slate-200 bg-slate-50 space-y-3">
          {!venta && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={imprimirTicket}
                onChange={e => setImprimirTicket(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              🖨️ Imprimir ticket al crear la venta
            </label>
          )}
          <div className="flex gap-3">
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
    </div>
  );
}
