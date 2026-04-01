'use client';
import { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface Gasto {
  id: number;
  monto: number;
  notas: string;
}

interface DesglosePorCategoriaProps {
  categoriaNombre: string;
  categoriaEmoji: string;
  categoriaId: number;
  mes: string;
}

interface GastoAgrupado {
  tipo: string;
  monto: number;
  cantidad: number;
}

export function DesglosePorCategoria({
  categoriaNombre,
  categoriaEmoji,
  categoriaId,
  mes,
}: DesglosePorCategoriaProps) {
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (expanded) {
      loadGastos();
    }
  }, [expanded, categoriaId, mes]);

  const loadGastos = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/gastos/items?mes=${mes}&categoria_id=${categoriaId}`
      );
      if (res.ok) {
        const data = await res.json();
        setGastos(data.gastos || []);
      }
    } catch (error) {
      console.error('Error cargando gastos:', error);
    } finally {
      setLoading(false);
    }
  };

  // Agrupar gastos por tipo (notas)
  const gastosAgrupados = gastos.reduce((acc, gasto) => {
    const tipo = gasto.notas || 'Sin detalle';
    const existing = acc.find(g => g.tipo === tipo);
    if (existing) {
      existing.monto += gasto.monto;
      existing.cantidad += 1;
    } else {
      acc.push({ tipo, monto: gasto.monto, cantidad: 1 });
    }
    return acc;
  }, [] as GastoAgrupado[]);

  const total = gastosAgrupados.reduce((sum, g) => sum + g.monto, 0);

  if (gastos.length === 0) return null;

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-4 bg-gray-50 hover:bg-gray-100 transition"
      >
        <div className="flex items-center gap-3">
          {expanded ? (
            <ChevronUp size={20} className="text-orange-500" />
          ) : (
            <ChevronDown size={20} className="text-orange-500" />
          )}
          <h3 className="font-semibold text-gray-900">
            {categoriaEmoji} Desglose de gastos de {categoriaNombre}
          </h3>
        </div>
        <span className="font-semibold text-orange-600">${total.toLocaleString('es-AR')}</span>
      </button>

      {expanded && (
        <div className="p-4 space-y-3">
          {gastosAgrupados.map((gasto, idx) => (
            <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex-1">
                <p className="font-medium text-gray-900">{gasto.tipo}</p>
                <p className="text-xs text-gray-500">
                  {gasto.cantidad} {gasto.cantidad === 1 ? 'gasto' : 'gastos'}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-gray-900">
                  ${gasto.monto.toLocaleString('es-AR')}
                </p>
                {gasto.cantidad > 1 && (
                  <p className="text-xs text-gray-500">
                    Promedio: ${(gasto.monto / gasto.cantidad).toLocaleString('es-AR')}
                  </p>
                )}
              </div>
            </div>
          ))}

          {gastosAgrupados.length > 1 && (
            <div className="border-t pt-3 flex justify-between items-center font-semibold text-gray-900">
              <span>Total:</span>
              <span>${total.toLocaleString('es-AR')}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
