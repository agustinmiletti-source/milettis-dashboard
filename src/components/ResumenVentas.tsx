import { DollarSign, ShoppingCart, TrendingUp } from 'lucide-react';

interface ResumenVentasProps {
  totalVentas: number;
  cantidadVentas: number;
  promedioVenta: number;
}

function fmt(n: number) {
  return '$' + n.toLocaleString('es-AR', { maximumFractionDigits: 0 });
}

export function ResumenVentas({
  totalVentas,
  cantidadVentas,
  promedioVenta,
}: ResumenVentasProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Total Ventas */}
      <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-6 border border-orange-200">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-orange-700">Total Ventas</p>
            <p className="text-3xl font-bold text-orange-900 mt-2">{fmt(totalVentas)}</p>
          </div>
          <DollarSign className="w-12 h-12 text-orange-400 opacity-80" />
        </div>
      </div>

      {/* Cantidad de Ventas */}
      <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-6 border border-blue-200">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-blue-700">Transacciones</p>
            <p className="text-3xl font-bold text-blue-900 mt-2">{cantidadVentas}</p>
          </div>
          <ShoppingCart className="w-12 h-12 text-blue-400 opacity-80" />
        </div>
      </div>

      {/* Promedio de Venta */}
      <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-6 border border-green-200">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-green-700">Ticket Promedio</p>
            <p className="text-3xl font-bold text-green-900 mt-2">{fmt(promedioVenta)}</p>
          </div>
          <TrendingUp className="w-12 h-12 text-green-400 opacity-80" />
        </div>
      </div>
    </div>
  );
}
