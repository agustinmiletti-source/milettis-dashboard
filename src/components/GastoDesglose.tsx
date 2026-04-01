'use client';
import { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

interface Gasto {
  id: number;
  monto: number;
  notas: string;
}

interface GastoDesgloseProps {
  categoriaNombre: string;
  categoriaId: number;
  mes: string;
  onGastoDeleted: () => void;
}

export function GastoDesglose({ categoriaNombre, categoriaId, mes, onGastoDeleted }: GastoDesgloseProps) {
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (expanded) {
      loadGastos();
    }
  }, [expanded, categoriaNombre, categoriaId, mes]);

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

  const handleDeleteGasto = async (gastoId: number) => {
    try {
      const res = await fetch(`/api/gastos/${gastoId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        toast.success('Gasto eliminado');
        loadGastos();
        onGastoDeleted();
      } else {
        toast.error('Error al eliminar gasto');
      }
    } catch (error) {
      toast.error('Error al eliminar gasto');
    }
  };

  const total = gastos.reduce((sum, g) => sum + g.monto, 0);

  if (gastos.length === 0) return null;

  return (
    <div className="mt-3 space-y-2">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 transition"
      >
        {expanded ? (
          <ChevronUp size={16} className="text-orange-500" />
        ) : (
          <ChevronDown size={16} className="text-orange-500" />
        )}
        <strong>{gastos.length} gasto{gastos.length !== 1 ? 's' : ''}</strong> cargado{gastos.length !== 1 ? 's' : ''} ({gastos.length > 1 ? `$${total.toLocaleString('es-AR')}` : ''})
      </button>

      {expanded && (
        <div className="bg-gray-50 rounded-lg p-3 space-y-2 border border-gray-200">
          {gastos.map(gasto => (
            <div key={gasto.id} className="flex items-center justify-between text-sm p-2 bg-white rounded border border-gray-100">
              <div className="flex-1">
                <p className="font-medium text-gray-900">{gasto.notas || 'Sin detalle'}</p>
                <p className="text-gray-500 text-xs">ID: {gasto.id}</p>
              </div>
              <div className="flex items-center gap-3">
                <p className="font-semibold text-gray-900 min-w-[80px] text-right">
                  ${gasto.monto.toLocaleString('es-AR')}
                </p>
                <button
                  onClick={() => handleDeleteGasto(gasto.id)}
                  className="text-gray-300 hover:text-red-500 transition p-1"
                  title="Eliminar"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
          {gastos.length > 1 && (
            <div className="flex justify-between items-center pt-2 border-t border-gray-200 text-sm font-semibold">
              <span>Total {categoriaNombre}:</span>
              <span>${total.toLocaleString('es-AR')}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
