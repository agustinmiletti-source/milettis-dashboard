'use client';
import { useEffect, useState } from 'react';
import { ShoppingCart, ChevronDown, ChevronUp } from 'lucide-react';

interface VentaItem {
  nombre: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}

interface VentasResumenProps {
  mes: string; // YYYY-MM format
}

function fmt(n: number) {
  return '$' + n.toLocaleString('es-AR', { maximumFractionDigits: 0 });
}

export function VentasResumenIngresos({ mes }: VentasResumenProps) {
  const [ventasData, setVentasData] = useState<{
    totalMes: number;
    cantidadVentas: number;
    promedioVenta: number;
    ventas: Array<{
      fecha_venta: string;
      monto_total: number;
      items: VentaItem[];
      metodo_pago?: string;
    }>;
  } | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    const [year, month] = mes.split('-');
    const daysInMonth = new Date(parseInt(year), parseInt(month), 0).getDate();
    const fechaInicio = `${mes}-01`;
    const fechaFin = `${mes}-${String(daysInMonth).padStart(2, '0')}`;

    fetch(`/api/ventas?fecha_inicio=${fechaInicio}&fecha_fin=${fechaFin}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.ventas) {
          const totalMes = data.ventas.reduce((sum: number, v: any) => sum + v.monto_total, 0);
          const cantidadVentas = data.ventas.length;
          setVentasData({
            totalMes,
            cantidadVentas,
            promedioVenta: cantidadVentas > 0 ? Math.round(totalMes / cantidadVentas) : 0,
            ventas: data.ventas,
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [mes]);

  if (!ventasData || ventasData.totalMes === 0) {
    return null;
  }

  return (
    <div className="bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200 rounded-lg overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-4 py-3 flex items-center justify-between hover:bg-orange-100/50 transition-colors"
      >
        <div className="flex items-center gap-3 flex-1">
          <ShoppingCart className="w-5 h-5 text-orange-600" />
          <div className="text-left">
            <p className="font-semibold text-orange-900">🛒 Ventas en el Local</p>
            <p className="text-sm text-orange-700">
              {ventasData.cantidadVentas} venta{ventasData.cantidadVentas !== 1 ? 's' : ''} • Total: {fmt(ventasData.totalMes)}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-bold text-orange-900">{fmt(ventasData.totalMes)}</p>
          <p className="text-xs text-orange-700">Promedio: {fmt(ventasData.promedioVenta)}</p>
        </div>
        {expanded ? (
          <ChevronUp className="w-5 h-5 text-orange-600 ml-2" />
        ) : (
          <ChevronDown className="w-5 h-5 text-orange-600 ml-2" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-orange-200 bg-white">
          {ventasData.ventas.length === 0 ? (
            <div className="p-4 text-center text-slate-500 text-sm">
              No hay ventas en este mes
            </div>
          ) : (
            <div className="divide-y divide-orange-100">
              {ventasData.ventas.map((venta, idx) => (
                <div key={idx} className="p-4 hover:bg-orange-50/50">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <p className="font-medium text-slate-900">{venta.fecha_venta}</p>
                      <div className="mt-2 space-y-1">
                        {venta.items.map((item, itemIdx) => (
                          <div key={itemIdx} className="text-sm text-slate-600 ml-2">
                            <span>{item.nombre}</span>
                            <span className="text-slate-400 mx-1">×</span>
                            <span>{item.cantidad}</span>
                            <span className="float-right text-slate-700 font-medium">
                              {fmt(item.subtotal)}
                            </span>
                          </div>
                        ))}
                      </div>
                      {venta.metodo_pago && (
                        <p className="text-xs text-slate-500 mt-2">
                          Método: {venta.metodo_pago === 'efectivo' ? '💵' : venta.metodo_pago === 'tarjeta' ? '💳' : '📱'} {venta.metodo_pago}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-orange-700">{fmt(venta.monto_total)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
