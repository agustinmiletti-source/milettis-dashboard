'use client';
import { useState, useEffect } from 'react';
import { ChevronDown, Package, Loader } from 'lucide-react';

interface Item {
  nombre: string;
  cantidad: number;
  precio_total: number;
  precio_promedio: number;
}

interface FudoItemsDesgloseProps {
  mes: string;
}

export function FudoItemsDesglose({ mes }: FudoItemsDesgloseProps) {
  const [expanded, setExpanded] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [detalles, setDetalles] = useState<any>(null);

  const loadItems = async () => {
    if (!mes) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/fudo/items?mes=${mes}`);
      const data = await res.json();

      if (res.ok) {
        setItems(data.items || []);
        setDetalles(data.detalles);
      }
    } catch (error) {
      console.error('Error loading items:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (expanded && items.length === 0) {
      loadItems();
    }
  }, [expanded]);

  if (!detalles && !expanded) {
    // Try to load detalles even when not expanded (for showing summary)
    useEffect(() => {
      if (!mes) return;
      const fetchDetalles = async () => {
        try {
          const res = await fetch(`/api/fudo/items?mes=${mes}`);
          const data = await res.json();
          if (res.ok) {
            setDetalles(data.detalles);
          }
        } catch (error) {
          // Silently fail for background load
        }
      };
      fetchDetalles();
    }, [mes]);
  }

  if (!detalles) return null;

  const fmt = (n: number) => '$' + n.toLocaleString('es-AR', { maximumFractionDigits: 0 });

  return (
    <div className="mt-4 border rounded-lg overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-4 hover:bg-gray-50 flex items-center justify-between transition"
      >
        <div className="flex items-center gap-3">
          <div className="bg-blue-100 p-2 rounded-lg">
            <Package className="text-blue-600" size={18} />
          </div>
          <div className="text-left">
            <p className="font-semibold text-gray-900 text-sm">Ventas desde FUDO</p>
            <p className="text-xs text-gray-500">
              {detalles.items_unicos} productos • {detalles.sales_count || 0} transacciones
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="font-semibold text-gray-900">{fmt(detalles.total_vendido || 0)}</p>
            <p className="text-xs text-gray-500">Total vendido</p>
          </div>
          <ChevronDown
            size={20}
            className={`text-gray-400 transition ${expanded ? 'rotate-180' : ''}`}
          />
        </div>
      </button>

      {expanded && (
        <div className="border-t p-4 bg-gray-50">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader size={20} className="animate-spin text-gray-400" />
            </div>
          ) : items.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-4">
              No hay ventas de FUDO para este mes
            </p>
          ) : (
            <div className="space-y-2">
              {items.map((item) => (
                <div
                  key={item.nombre}
                  className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200"
                >
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">{item.nombre}</p>
                    <p className="text-xs text-gray-500">
                      {item.cantidad} unidades • Promedio: {fmt(item.precio_promedio)}/u
                    </p>
                  </div>
                  <p className="font-semibold text-gray-900 ml-4 whitespace-nowrap">
                    {fmt(item.precio_total)}
                  </p>
                </div>
              ))}

              {/* Summary */}
              <div className="mt-4 pt-4 border-t border-gray-200">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Total:</span>
                  <span className="font-bold text-gray-900">{fmt(detalles.total_vendido || 0)}</span>
                </div>
                <div className="flex items-center justify-between text-sm mt-2">
                  <span className="text-gray-600">Promedio por transacción:</span>
                  <span className="text-gray-900">{fmt(detalles.promedio_por_venta || 0)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
