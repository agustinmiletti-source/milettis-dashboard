'use client';

import { useState, useEffect } from 'react';
import { X, Plus, Trash2, Eye, CreditCard } from 'lucide-react';
import { toast } from 'sonner';
import { SelectorProductos } from './SelectorProductos';
import { PreviewTicket } from './PreviewTicket';
import { generarComprobanteHTML } from '@/lib/ticket-generator';
import { printTicketHTML } from '@/lib/print-ticket';

interface Receta {
  id: number;
  nombre: string;
  precio_venta: number;
  mostrar_en_ventas?: boolean;
  categoria_id?: number;
  categoria_nombre?: string;
  categoria_emoji?: string;
}

interface Item {
  id?: string;
  receta_id?: number;
  nombre: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}

interface Mesa {
  id: number;
  numero: number;
  estado: 'libre' | 'ocupada' | 'pagando';
  total_consumido: number;
  items: Item[];
  fecha_abierta?: string;
}

interface MesaModalProps {
  mesa: Mesa;
  onClose: () => void;
}

export function MesaModal({ mesa, onClose }: MesaModalProps) {
  // Ensure all items have IDs (for React rendering)
  const itemsWithIds = (mesa.items || []).map((item, idx) => ({
    ...item,
    id: item.id || `item-${idx}-${Date.now()}`,
  }));

  const [items, setItems] = useState<Item[]>(itemsWithIds);
  const [showSelector, setShowSelector] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [metodo_pago, setMetodoPago] = useState('Efectivo');
  const [recetas, setRecetas] = useState<Receta[]>([]);

  useEffect(() => {
    // Load recetas for the selector
    fetch('/api/recetas')
      .then(r => (r.ok ? r.json() : []))
      .then(data => setRecetas((Array.isArray(data) ? data : []).filter((r: Receta) => r.mostrar_en_ventas !== false)))
      .catch(() => setRecetas([]));
  }, []);

  const total = items.reduce((sum, item) => sum + item.subtotal, 0);

  const handleAddItem = (product: { nombre: string; receta_id?: number; precio_unitario: number; cantidad?: number }) => {
    const qty = product.cantidad && product.cantidad > 0 ? product.cantidad : 1;
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.receta_id === product.receta_id || i.nombre === product.nombre);
      let updated: Item[];
      if (idx >= 0) {
        updated = prev.map((it, i) => (i === idx
          ? { ...it, cantidad: it.cantidad + qty, subtotal: (it.cantidad + qty) * it.precio_unitario }
          : it));
      } else {
        updated = [...prev, {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          receta_id: product.receta_id, nombre: product.nombre,
          cantidad: qty, precio_unitario: product.precio_unitario, subtotal: product.precio_unitario * qty,
        }];
      }
      saveMesa(updated);
      return updated;
    });
    setShowSelector(false);
    toast.success('Producto agregado');
  };

  const handleRemoveItem = (id: string) => {
    const updated = items.filter((item) => item.id !== id);
    setItems(updated);
    saveMesa(updated);
  };

  const handleQuantityChange = (id: string, newQuantity: number) => {
    if (newQuantity < 1) return;

    const updated = items.map((item) => {
      if (item.id === id) {
        return {
          ...item,
          cantidad: newQuantity,
          subtotal: newQuantity * item.precio_unitario,
        };
      }
      return item;
    });

    setItems(updated);
    saveMesa(updated);
  };

  const saveMesa = async (itemsToSave: Item[]) => {
    try {
      const total = itemsToSave.reduce((sum, item) => sum + item.subtotal, 0);

      const res = await fetch(`/api/mesas/${mesa.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: itemsToSave,
          total_consumido: total,
          estado: itemsToSave.length > 0 ? 'ocupada' : 'libre',
        }),
      });

      if (!res.ok) {
        toast.error('Error al guardar mesa');
      }
    } catch (error) {
      console.error('Error saving mesa:', error);
    }
  };

  const handleCloseMesa = async () => {
    if (items.length === 0) {
      toast.error('Agrega al menos un producto antes de cerrar');
      return;
    }

    if (!confirm(`¿Cerrar Mesa #${mesa.numero} con total $${total.toLocaleString('es-AR')}?`)) {
      return;
    }

    setSaving(true);

    try {
      const res = await fetch(`/api/mesas/${mesa.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metodo_pago,
          notas: `Mesa ${mesa.numero}`,
        }),
      });

      if (res.ok) {
        toast.success('Mesa cerrada y venta creada');
        printTicketHTML(ticketHTML); // imprime el ticket al cerrar (igual que en Ventas)
        onClose();
      } else {
        toast.error('Error al cerrar mesa');
      }
    } catch (error) {
      toast.error('Error al cerrar mesa');
    } finally {
      setSaving(false);
    }
  };

  const ticketHTML = generarComprobanteHTML({
    items,
    total,
    subtitulo: `Mesa #${mesa.numero}`,
  });

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b p-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Mesa #{mesa.numero}</h2>
            <p className="text-sm text-gray-500">
              {mesa.fecha_abierta && new Date(mesa.fecha_abierta).toLocaleTimeString('es-AR')}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {/* Items Table */}
          {items.length > 0 && (
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 mb-3">Consumo</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between bg-white p-2 rounded border">
                    <div className="flex-1">
                      <p className="font-medium text-sm">{item.nombre}</p>
                      <p className="text-xs text-gray-500">${item.precio_unitario.toLocaleString('es-AR')}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleQuantityChange(item.id || '', item.cantidad - 1)}
                        className="px-2 py-1 bg-gray-200 rounded text-sm"
                        disabled={item.cantidad <= 1}
                      >
                        −
                      </button>
                      <span className="w-6 text-center font-medium text-sm">{item.cantidad}</span>
                      <button
                        onClick={() => handleQuantityChange(item.id || '', item.cantidad + 1)}
                        className="px-2 py-1 bg-gray-200 rounded text-sm"
                      >
                        +
                      </button>
                      <span className="font-semibold text-sm w-16 text-right">
                        ${item.subtotal.toLocaleString('es-AR')}
                      </span>
                      <button
                        onClick={() => handleRemoveItem(item.id || '')}
                        className="text-red-500 hover:text-red-700 transition"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Selector */}
          {showSelector && (
            <div className="border-2 border-amber-300 rounded-lg p-4 bg-amber-50">
              <SelectorProductos recetas={recetas} onSelectProduct={handleAddItem} />
              <button
                onClick={() => setShowSelector(false)}
                className="w-full mt-3 bg-gray-200 text-gray-700 py-2 rounded-lg"
              >
                Cancelar
              </button>
            </div>
          )}

          {/* Preview */}
          {showPreview && (
            <PreviewTicket html={ticketHTML} onClose={() => setShowPreview(false)} />
          )}

          {/* Total */}
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
            <div className="flex justify-between items-center">
              <span className="text-lg font-bold text-gray-900">TOTAL</span>
              <span className="text-2xl font-bold text-orange-600">
                ${total.toLocaleString('es-AR')}
              </span>
            </div>
          </div>

          {/* Método de Pago */}
          {items.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Método de Pago</label>
              <select
                value={metodo_pago}
                onChange={(e) => setMetodoPago(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="Efectivo">💵 Efectivo</option>
                <option value="Transferencia">🏦 Transferencia</option>
                <option value="QR">📲 QR</option>
                <option value="Tarjeta de Debito">💳 Tarjeta de Débito</option>
                <option value="Tarjeta de Credito">💳 Tarjeta de Crédito</option>
              </select>
            </div>
          )}
        </div>

        {/* Buttons */}
        <div className="sticky bottom-0 bg-white border-t p-4 flex flex-col sm:flex-row gap-2">
          {!showSelector && !showPreview && (
            <>
              <button
                onClick={() => setShowSelector(true)}
                className="flex-1 flex items-center justify-center gap-2 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700"
              >
                <Plus size={18} /> Agregar Producto
              </button>

              {items.length > 0 && (
                <>
                  <button
                    onClick={() => setShowPreview(true)}
                    className="flex items-center justify-center gap-2 bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700"
                  >
                    <Eye size={18} /> Ver Cuenta
                  </button>

                  <button
                    onClick={handleCloseMesa}
                    disabled={saving}
                    className="flex-1 flex items-center justify-center gap-2 bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
                  >
                    <CreditCard size={18} /> {saving ? 'Cerrando...' : 'Pagar y Cerrar'}
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
